var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
import { app, BrowserWindow, ipcMain } from 'electron';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readFile, writeFile, mkdir, readdir, unlink } from 'fs/promises';
import { existsSync } from 'fs';
// ES module compatibility
var __filename = fileURLToPath(import.meta.url);
var __dirname = dirname(__filename);
// Keep a global reference of the window object
var mainWindow = null;
var isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
// Data directory for storing conversations
var getDataPath = function () {
    var userDataPath = app.getPath('userData');
    return join(userDataPath, 'conversations');
};
// Ensure data directory exists
var ensureDataDirectory = function () { return __awaiter(void 0, void 0, void 0, function () {
    var dataPath;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                dataPath = getDataPath();
                if (!!existsSync(dataPath)) return [3 /*break*/, 2];
                return [4 /*yield*/, mkdir(dataPath, { recursive: true })];
            case 1:
                _a.sent();
                _a.label = 2;
            case 2: return [2 /*return*/];
        }
    });
}); };
function createWindow() {
    // Determine preload path
    var preloadPath = isDev
        ? join(__dirname, 'preload.js') // In dev, preload should be built
        : join(__dirname, 'preload.js'); // In production, use built file
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        backgroundColor: '#ffffff',
        titleBarStyle: 'hiddenInset', // macOS style
        frame: true,
        webPreferences: {
            preload: preloadPath,
            nodeIntegration: false,
            contextIsolation: true
        }
    });
    // Load the app
    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
        mainWindow.webContents.openDevTools();
    }
    else {
        mainWindow.loadFile(join(__dirname, '../dist/index.html'));
    }
    mainWindow.on('closed', function () {
        mainWindow = null;
    });
}
// IPC Handlers for conversation management
// Get all conversations
ipcMain.handle('get-conversations', function () { return __awaiter(void 0, void 0, void 0, function () {
    var dataPath, files, conversations, error_1;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, ensureDataDirectory()];
            case 1:
                _a.sent();
                dataPath = getDataPath();
                _a.label = 2;
            case 2:
                _a.trys.push([2, 5, , 6]);
                return [4 /*yield*/, readdir(dataPath)];
            case 3:
                files = _a.sent();
                return [4 /*yield*/, Promise.all(files
                        .filter(function (file) { return file.endsWith('.json'); })
                        .map(function (file) { return __awaiter(void 0, void 0, void 0, function () {
                        var filePath, content, data;
                        return __generator(this, function (_a) {
                            switch (_a.label) {
                                case 0:
                                    filePath = join(dataPath, file);
                                    return [4 /*yield*/, readFile(filePath, 'utf-8')];
                                case 1:
                                    content = _a.sent();
                                    data = JSON.parse(content);
                                    return [2 /*return*/, {
                                            id: data.id,
                                            title: data.title,
                                            createdAt: data.createdAt,
                                            updatedAt: data.updatedAt
                                        }];
                            }
                        });
                    }); }))
                    // Sort by updatedAt descending
                ];
            case 4:
                conversations = _a.sent();
                // Sort by updatedAt descending
                return [2 /*return*/, conversations.sort(function (a, b) {
                        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
                    })];
            case 5:
                error_1 = _a.sent();
                console.error('Error reading conversations:', error_1);
                return [2 /*return*/, []];
            case 6: return [2 /*return*/];
        }
    });
}); });
// Get a specific conversation
ipcMain.handle('get-conversation', function (_, conversationId) { return __awaiter(void 0, void 0, void 0, function () {
    var filePath, content, error_2;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, ensureDataDirectory()];
            case 1:
                _a.sent();
                filePath = join(getDataPath(), "".concat(conversationId, ".json"));
                _a.label = 2;
            case 2:
                _a.trys.push([2, 4, , 5]);
                if (!existsSync(filePath)) {
                    return [2 /*return*/, null];
                }
                return [4 /*yield*/, readFile(filePath, 'utf-8')];
            case 3:
                content = _a.sent();
                return [2 /*return*/, JSON.parse(content)];
            case 4:
                error_2 = _a.sent();
                console.error('Error reading conversation:', error_2);
                return [2 /*return*/, null];
            case 5: return [2 /*return*/];
        }
    });
}); });
// Save a conversation
ipcMain.handle('save-conversation', function (_, conversation) { return __awaiter(void 0, void 0, void 0, function () {
    var filePath, error_3;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, ensureDataDirectory()];
            case 1:
                _a.sent();
                filePath = join(getDataPath(), "".concat(conversation.id, ".json"));
                _a.label = 2;
            case 2:
                _a.trys.push([2, 4, , 5]);
                return [4 /*yield*/, writeFile(filePath, JSON.stringify(conversation, null, 2), 'utf-8')];
            case 3:
                _a.sent();
                return [2 /*return*/, { success: true }];
            case 4:
                error_3 = _a.sent();
                console.error('Error saving conversation:', error_3);
                return [2 /*return*/, { success: false, error: String(error_3) }];
            case 5: return [2 /*return*/];
        }
    });
}); });
// Delete a conversation
ipcMain.handle('delete-conversation', function (_, conversationId) { return __awaiter(void 0, void 0, void 0, function () {
    var filePath, error_4;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, ensureDataDirectory()];
            case 1:
                _a.sent();
                filePath = join(getDataPath(), "".concat(conversationId, ".json"));
                _a.label = 2;
            case 2:
                _a.trys.push([2, 5, , 6]);
                if (!existsSync(filePath)) return [3 /*break*/, 4];
                return [4 /*yield*/, unlink(filePath)];
            case 3:
                _a.sent();
                _a.label = 4;
            case 4: return [2 /*return*/, { success: true }];
            case 5:
                error_4 = _a.sent();
                console.error('Error deleting conversation:', error_4);
                return [2 /*return*/, { success: false, error: String(error_4) }];
            case 6: return [2 /*return*/];
        }
    });
}); });
// App lifecycle
app.whenReady().then(function () {
    createWindow();
    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});
app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
