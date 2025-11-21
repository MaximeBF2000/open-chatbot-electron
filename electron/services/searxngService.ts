import { spawn } from 'child_process'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { app } from 'electron'
import { platform } from 'os'
import { readFile, writeFile } from 'fs/promises'
import { randomBytes } from 'crypto'

// ES module compatibility
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/**
 * SearXNG Service Status
 */
export type SearXNGStatus =
  | 'checking'
  | 'available'
  | 'unavailable'
  | 'starting'
  | 'running'
  | 'error'

export interface SearXNGServiceState {
  status: SearXNGStatus
  dockerAvailable: boolean
  searxngRunning: boolean
  error?: string
}

/**
 * SearXNG Service
 *
 * Manages SearXNG Docker container lifecycle:
 * - Checks for Docker installation
 * - Starts/stops SearXNG
 * - Monitors SearXNG status
 * - Provides status updates
 */
class SearXNGService {
  private state: SearXNGServiceState = {
    status: 'checking',
    dockerAvailable: false,
    searxngRunning: false
  }

  private statusListeners: Set<(state: SearXNGServiceState) => void> = new Set()
  private readonly SEARXNG_URL = 'http://localhost:8888'
  private readonly SEARXNG_DIR: string

  constructor() {
    // Determine SearXNG directory path
    // In development: project root / searxng
    // In production: app resources / searxng
    if (app.isPackaged) {
      // In packaged app, searxng is in resources (extraResources)
      // process.resourcesPath points to the resources directory
      this.SEARXNG_DIR = join(process.resourcesPath, 'searxng')
    } else {
      // In development, use project root relative to electron directory
      // __dirname is electron/dist-electron in dev, so go up two levels
      this.SEARXNG_DIR = join(__dirname, '../../searxng')
    }

    console.log(`[SearXNG Service] SearXNG directory: ${this.SEARXNG_DIR}`)
    console.log(`[SearXNG Service] App is packaged: ${app.isPackaged}`)
  }

  /**
   * Subscribe to status updates
   */
  onStatusChange(listener: (state: SearXNGServiceState) => void): () => void {
    this.statusListeners.add(listener)
    // Immediately notify of current state
    listener(this.state)

    // Return unsubscribe function
    return () => {
      this.statusListeners.delete(listener)
    }
  }

  /**
   * Notify all listeners of state change
   */
  private notifyListeners(): void {
    this.statusListeners.forEach(listener => listener(this.state))
  }

  /**
   * Update state and notify listeners
   */
  private setState(updates: Partial<SearXNGServiceState>): void {
    this.state = { ...this.state, ...updates }
    this.notifyListeners()
  }

  /**
   * Check if Docker is installed and available
   * Public method for use by tools
   * Tries multiple methods to find Docker
   */
  async checkDockerAvailable(): Promise<boolean> {
    // Method 1: Try docker command directly (if in PATH)
    try {
      await this.execCommand('docker --version')
      console.log('[SearXNG Service] Docker found via PATH')
      return true
    } catch (error) {
      console.log(
        '[SearXNG Service] Docker not in PATH, trying common locations...'
      )
    }

    // Method 2: Try common Docker installation paths
    const commonPaths = [
      '/usr/local/bin/docker', // macOS/Linux common location
      '/usr/bin/docker', // Linux
      '/opt/homebrew/bin/docker', // macOS Apple Silicon Homebrew
      'C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe', // Windows
      'C:\\Program Files (x86)\\Docker\\Docker\\resources\\bin\\docker.exe' // Windows 32-bit
    ]

    for (const dockerPath of commonPaths) {
      try {
        await this.execCommand(`"${dockerPath}" --version`)
        console.log(`[SearXNG Service] Docker found at: ${dockerPath}`)
        return true
      } catch {
        // Continue to next path
      }
    }

    // Method 3: On macOS, check if Docker Desktop socket exists (indicates Docker is running)
    if (platform() === 'darwin') {
      const { existsSync } = await import('fs')
      const dockerSocket = '/var/run/docker.sock'
      if (existsSync(dockerSocket)) {
        console.log(
          '[SearXNG Service] Docker socket found, Docker Desktop appears to be running'
        )
        // Try to use docker via full path
        try {
          await this.execCommand('/usr/local/bin/docker --version')
          return true
        } catch {
          // Socket exists but docker command not found - Docker Desktop might be running
          // but docker CLI not in PATH. We'll still return true since the socket exists.
          console.log(
            '[SearXNG Service] Docker socket exists but docker CLI not accessible'
          )
          return true // Assume Docker is available if socket exists
        }
      }
    }

    console.log('[SearXNG Service] Docker not found in any common location')
    return false
  }

  /**
   * Check if SearXNG is running by making a request to the API
   * Public method for use by tools
   */
  async checkSearXNGRunning(): Promise<boolean> {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 2000) // 2 second timeout

      const response = await fetch(
        `${this.SEARXNG_URL}/search?q=test&format=json`,
        {
          method: 'GET',
          signal: controller.signal
        }
      )

      clearTimeout(timeoutId)
      return response.ok
    } catch {
      return false
    }
  }

  /**
   * Execute a shell command with proper shell handling
   * Uses enhanced PATH to find Docker even if not in Electron's default PATH
   * Uses shell: true to let Node.js find the shell automatically
   */
  private async execCommand(
    command: string,
    options: { cwd?: string; timeout?: number } = {}
  ): Promise<{ stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
      // Enhance environment with common PATH additions
      const env = { ...process.env }

      // Add common paths where Docker might be installed
      const commonPaths = [
        '/usr/local/bin',
        '/opt/homebrew/bin', // macOS Apple Silicon Homebrew
        '/opt/homebrew/sbin',
        '/usr/bin',
        '/bin',
        '/usr/sbin',
        '/sbin'
      ]

      const currentPath = env.PATH || ''
      // Combine common paths with existing PATH, removing duplicates
      const pathArray = [...commonPaths, ...currentPath.split(':')]
      const uniquePaths = Array.from(new Set(pathArray.filter(Boolean)))
      env.PATH = uniquePaths.join(':')

      // Use shell: true to let Node.js automatically find and use the system shell
      // This is more reliable in Electron environments
      const child = spawn(command, {
        shell: true, // Let Node.js find the shell automatically
        cwd: options.cwd,
        env,
        stdio: ['ignore', 'pipe', 'pipe']
      })

      let stdout = ''
      let stderr = ''
      let timeoutId: NodeJS.Timeout | null = null

      child.stdout?.on('data', data => {
        stdout += data.toString()
      })

      child.stderr?.on('data', data => {
        stderr += data.toString()
      })

      if (options.timeout) {
        timeoutId = setTimeout(() => {
          child.kill()
          reject(new Error(`Command timeout after ${options.timeout}ms`))
        }, options.timeout)
      }

      child.on('close', code => {
        if (timeoutId) clearTimeout(timeoutId)
        if (code === 0) {
          resolve({ stdout, stderr })
        } else {
          reject(
            new Error(`Command failed with code ${code}: ${stderr || stdout}`)
          )
        }
      })

      child.on('error', error => {
        if (timeoutId) clearTimeout(timeoutId)
        reject(error)
      })
    })
  }

  /**
   * Get Docker Compose command (handles both 'docker compose' and 'docker-compose')
   */
  private async getDockerComposeCommand(): Promise<string> {
    try {
      // Try 'docker compose' first (newer syntax)
      await this.execCommand('docker compose version')
      return 'docker compose'
    } catch {
      // Fall back to 'docker-compose' (older syntax)
      try {
        await this.execCommand('docker-compose --version')
        return 'docker-compose'
      } catch {
        throw new Error('Docker Compose not found')
      }
    }
  }

  /**
   * Start SearXNG containers
   */
  async startSearXNG(): Promise<{ success: boolean; error?: string }> {
    try {
      this.setState({ status: 'starting' })

      // Check Docker first
      const dockerAvailable = await this.checkDockerAvailable()
      if (!dockerAvailable) {
        this.setState({
          status: 'unavailable',
          dockerAvailable: false,
          error: 'Docker is not installed or not running'
        })
        return {
          success: false,
          error:
            'Docker is not installed or not running. Please install Docker Desktop.'
        }
      }

      this.setState({ dockerAvailable: true })

      // Get docker compose command
      const composeCmd = await this.getDockerComposeCommand()

      // Check if containers are already running
      const isRunning = await this.checkSearXNGRunning()
      if (isRunning) {
        this.setState({
          status: 'running',
          searxngRunning: true
        })
        return { success: true }
      }

      // Start containers
      await this.execCommand(`${composeCmd} up -d`, {
        cwd: this.SEARXNG_DIR,
        timeout: 30000 // 30 second timeout
      })

      // Wait a bit for containers to start
      await new Promise(resolve => setTimeout(resolve, 3000))

      // Check if it's running now
      const running = await this.checkSearXNGRunning()
      if (running) {
        this.setState({
          status: 'running',
          searxngRunning: true
        })
        return { success: true }
      } else {
        // Check container status
        await this.execCommand(`${composeCmd} ps`, {
          cwd: this.SEARXNG_DIR
        })

        this.setState({
          status: 'error',
          searxngRunning: false,
          error: 'SearXNG started but is not responding'
        })
        return {
          success: false,
          error:
            'SearXNG started but is not responding. Check logs for details.'
        }
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      this.setState({
        status: 'error',
        searxngRunning: false,
        error: errorMessage
      })

      return {
        success: false,
        error: errorMessage
      }
    }
  }

  /**
   * Stop SearXNG containers
   */
  async stopSearXNG(): Promise<{ success: boolean; error?: string }> {
    try {
      const composeCmd = await this.getDockerComposeCommand()

      await this.execCommand(`${composeCmd} down`, {
        cwd: this.SEARXNG_DIR,
        timeout: 30000
      })

      this.setState({
        status: 'unavailable',
        searxngRunning: false
      })

      return { success: true }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      return {
        success: false,
        error: errorMessage
      }
    }
  }

  /**
   * Ensure secret key is generated in settings.yml
   * SearXNG requires a non-default secret key to start
   */
  private async ensureSecretKey(): Promise<void> {
    try {
      const settingsPath = join(this.SEARXNG_DIR, 'searxng', 'settings.yml')
      const { existsSync } = await import('fs')
      
      if (!existsSync(settingsPath)) {
        console.log('[SearXNG Service] settings.yml not found, will use defaults')
        return
      }

      const settingsContent = await readFile(settingsPath, 'utf-8')

      // Check if secret key is still the default (various formats)
      const hasDefaultKey = 
        settingsContent.includes("secret_key: 'ultrasecretkey'") || 
        settingsContent.includes('secret_key: "ultrasecretkey"') ||
        settingsContent.includes('secret_key: ultrasecretkey')

      if (hasDefaultKey) {
        // Generate a new secret key (64 hex characters = 32 bytes)
        const secretKey = randomBytes(32).toString('hex')
        
        // Replace the secret key (handle various quote styles)
        const updatedContent = settingsContent.replace(
          /secret_key:\s*['"]?ultrasecretkey['"]?/,
          `secret_key: '${secretKey}'`
        )

        await writeFile(settingsPath, updatedContent, 'utf-8')
        console.log('[SearXNG Service] Generated and updated secret key in settings.yml')
      }
    } catch (error) {
      // If file doesn't exist or can't be read, that's okay - it will use defaults
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.log('[SearXNG Service] Could not update secret key:', errorMessage)
    }
  }

  /**
   * Initialize and check SearXNG status
   */
  async initialize(): Promise<void> {
    this.setState({ status: 'checking' })

    // Check Docker availability
    const dockerAvailable = await this.checkDockerAvailable()
    this.setState({ dockerAvailable })

    if (!dockerAvailable) {
      this.setState({
        status: 'unavailable',
        error: 'Docker is not installed or not running'
      })
      return
    }

    // Ensure secret key is generated before starting
    await this.ensureSecretKey()

    // Check if SearXNG is already running
    const searxngRunning = await this.checkSearXNGRunning()
    if (searxngRunning) {
      this.setState({
        status: 'running',
        searxngRunning: true
      })
      return
    }

    // Try to start SearXNG
    await this.startSearXNG()
  }

  /**
   * Stop monitoring (kept for cleanup compatibility, but monitoring is disabled)
   */
  stopMonitoring(): void {
    // No-op: monitoring is disabled - checks only happen on-demand
  }

  /**
   * Get current state
   */
  getState(): SearXNGServiceState {
    return { ...this.state }
  }
}

// Singleton instance
export const searxngService = new SearXNGService()
