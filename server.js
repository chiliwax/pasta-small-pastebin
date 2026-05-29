const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs').promises;
const session = require('express-session');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;

// Archive password (change this in production!)
const ARCHIVE_PASSWORD = process.env.ARCHIVE_PASSWORD || 'admin123';

// In-memory storage (in production, you'd use a database)
const pastes = new Map();

// Ensure uploads directory and load persisted file metadata
const uploadsDir = path.join(__dirname, 'uploads');
const filesMetaPath = path.join(uploadsDir, 'files.json');

async function ensureUploadsInitialized() {
    try {
        // Ensure uploads directory exists
        try {
            await fs.access(uploadsDir);
        } catch {
            await fs.mkdir(uploadsDir, { recursive: true });
        }

        // Load files.json if present
        try {
            const content = await fs.readFile(filesMetaPath, 'utf8');
            const items = JSON.parse(content);
            if (Array.isArray(items)) {
                for (const item of items) {
                    if (item && item.id) {
                        pastes.set(item.id, item);
                    }
                }
                console.log(`Loaded ${items.length} uploaded file records from files.json`);
            }
        } catch (err) {
            if (err.code === 'ENOENT') {
                // No metadata yet; create empty file
                await fs.writeFile(filesMetaPath, JSON.stringify([], null, 2), 'utf8');
            } else {
                console.error('Failed to load files.json:', err);
            }
        }
    } catch (e) {
        console.error('Uploads initialization error:', e);
    }
}

async function persistFilesMetadata() {
    try {
        const files = Array.from(pastes.values()).filter(p => !!p.originalName);
        await fs.writeFile(filesMetaPath, JSON.stringify(files, null, 2), 'utf8');
    } catch (e) {
        console.error('Failed to persist files metadata:', e);
    }
}

// File upload configuration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, 'uploads'));
    },
    filename: function (req, file, cb) {
        // Generate unique filename with original extension
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, file.fieldname + '-' + uniqueSuffix + ext);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
    },
    fileFilter: function (req, file, cb) {
        // Allow all file types for now, but you can add restrictions here
        cb(null, true);
    }
});

// Archive function to save pastes to file
async function archivePastes() {
    if (pastes.size === 0) {
        return { success: true, message: 'No pastes to archive', filename: null };
    }

    try {
        // Create archives directory if it doesn't exist
        const archiveDir = path.join(__dirname, 'archives');
        try {
            await fs.access(archiveDir);
        } catch {
            await fs.mkdir(archiveDir, { recursive: true });
        }

        // Create filename with timestamp
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `pastes-archive-${timestamp}.json`;
        const filepath = path.join(archiveDir, filename);

        // Convert Map to array for JSON serialization
        const pastesArray = Array.from(pastes.values());
        
        // Create archive data with metadata
        const archiveData = {
            archivedAt: new Date().toISOString(),
            totalPastes: pastesArray.length,
            pastes: pastesArray
        };

        // Write to file
        await fs.writeFile(filepath, JSON.stringify(archiveData, null, 2), 'utf8');
        
        console.log(`Archived ${pastesArray.length} pastes to ${filename}`);
        
        return {
            success: true,
            message: `Archived ${pastesArray.length} pastes`,
            filename: filename,
            filepath: filepath,
            count: pastesArray.length
        };
    } catch (error) {
        console.error('Archive error:', error);
        return {
            success: false,
            message: 'Failed to archive pastes',
            error: error.message
        };
    }
}

// CORS configuration
const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        
        // Allow any origin in development
        if (process.env.NODE_ENV !== 'production') {
            return callback(null, true);
        }
        
        // In production, allow specific origins
        const allowedOrigins = [
            'https://pasta.chiliwa.com',
            'https://chiliwa.com',
            'http://localhost:3000',
            'http://127.0.0.1:3000'
        ];
        
        if (allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    optionsSuccessStatus: 200,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'pastebin-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false, // Set to false for development (HTTP)
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        sameSite: 'lax'
    }
}));

// Middleware
app.use(cors(corsOptions));
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Add security headers
app.use((req, res, next) => {
    res.header('X-Content-Type-Options', 'nosniff');
    res.header('X-Frame-Options', 'DENY');
    res.header('X-XSS-Protection', '1; mode=block');
    next();
});

app.use(express.static('public'));

// Serve the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Authentication middleware for archives
function requireArchiveAuth(req, res, next) {
    if (req.session && req.session.archiveAuthenticated) {
        return next();
    } else {
        return res.status(401).json({ error: 'Authentication required' });
    }
}

// Logging middleware for debugging
app.use('/api', (req, res, next) => {
    console.log(`API Request: ${req.method} ${req.path} from ${req.get('Origin') || 'unknown origin'}`);
    next();
});

// API Routes

// Archive authentication endpoints
app.post('/api/auth/login', (req, res) => {
    const { password } = req.body;
    
    if (password === ARCHIVE_PASSWORD) {
        req.session.archiveAuthenticated = true;
        res.json({ success: true, message: 'Authentication successful' });
    } else {
        res.status(401).json({ success: false, error: 'Invalid password' });
    }
});

app.post('/api/auth/logout', (req, res) => {
    req.session.archiveAuthenticated = false;
    res.json({ success: true, message: 'Logged out successfully' });
});

app.get('/api/auth/status', (req, res) => {
    res.json({ 
        authenticated: !!(req.session && req.session.archiveAuthenticated) 
    });
});

// Create a new paste
app.post('/api/paste', (req, res) => {
    const { content, title } = req.body;
    
    if (!content) {
        return res.status(400).json({ error: 'Content is required' });
    }
    
    const id = uuidv4();
    const paste = {
        id,
        content,
        title: title || 'Untitled',
        createdAt: new Date().toISOString(),
        views: 0
    };
    
    pastes.set(id, paste);
    
    res.json({ 
        success: true, 
        id,
        url: `${req.protocol}://${req.get('host')}/paste/${id}`
    });
});

// Get a paste by ID
app.get('/api/paste/:id', (req, res) => {
    const { id } = req.params;
    const paste = pastes.get(id);
    
    if (!paste) {
        return res.status(404).json({ error: 'Paste not found' });
    }
    
    // Check if this is a file (has originalName property)
    if (paste.originalName) {
        return res.status(404).json({ error: 'Paste not found' });
    }
    
    // Increment view count
    paste.views++;
    
    res.json(paste);
});

// Get all pastes (for listing - optional feature)
app.get('/api/pastes', (req, res) => {
    const allPastes = Array.from(pastes.values())
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 10) // Return only the 10 most recent
        .map(paste => {
            // Check if it's a file or text paste
            if (paste.originalName) {
                // It's a file
                return {
                    id: paste.id,
                    title: paste.originalName,
                    createdAt: paste.createdAt,
                    views: paste.views,
                    preview: `📁 File (${paste.size} bytes)`,
                    type: 'file',
                    size: paste.size,
                    mimetype: paste.mimetype
                };
            } else {
                // It's a text paste
                return {
                    id: paste.id,
                    title: paste.title,
                    createdAt: paste.createdAt,
                    views: paste.views,
                    preview: paste.content.substring(0, 100) + (paste.content.length > 100 ? '...' : ''),
                    type: 'text'
                };
            }
        });
    
    res.json(allPastes);
});

// File upload endpoint
app.post('/api/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const id = uuidv4();
    const file = {
        id,
        originalName: req.file.originalname,
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        size: req.file.size,
        path: req.file.path,
        createdAt: new Date().toISOString(),
        views: 0
    };

    pastes.set(id, file);
    // Persist asynchronously (no await to avoid delaying response)
    persistFilesMetadata();

    res.json({
        success: true,
        id,
        url: `${req.protocol}://${req.get('host')}/file/${id}`,
        downloadUrl: `${req.protocol}://${req.get('host')}/download/${id}`,
        filename: file.originalName,
        size: file.size
    });
});

// Get file by ID
app.get('/api/file/:id', (req, res) => {
    const { id } = req.params;
    const file = pastes.get(id);

    if (!file) {
        return res.status(404).json({ error: 'File not found' });
    }

    // Check if this is actually a file (has originalName property)
    if (!file.originalName) {
        return res.status(404).json({ error: 'File not found' });
    }

    // Increment view count
    file.views++;

    res.json(file);
});

// Download file
app.get('/download/:id', (req, res) => {
    const { id } = req.params;
    const file = pastes.get(id);

    if (!file) {
        return res.status(404).send('File not found');
    }

    // Check if this is actually a file (has originalName property)
    if (!file.originalName) {
        return res.status(404).send('File not found');
    }

    const filePath = path.join(__dirname, 'uploads', file.filename);
    
    // Check if file exists on disk
    fs.access(filePath)
        .then(() => {
            res.download(filePath, file.originalName);
        })
        .catch(() => {
            res.status(404).send('File not found on disk');
        });
});

// Clear all pastes (with archive)
app.delete('/api/pastes', async (req, res) => {
    try {
        const count = pastes.size;
        
        if (count === 0) {
            return res.json({ 
                success: true, 
                message: 'No pastes to clear',
                count: 0,
                archived: false
            });
        }

        // Archive pastes before clearing
        const archiveResult = await archivePastes();
        
        if (!archiveResult.success) {
            return res.status(500).json({
                success: false,
                message: 'Failed to archive pastes before clearing',
                error: archiveResult.error
            });
        }

        // Clear the pastes from memory
        pastes.clear();
        console.log(`Cleared ${count} pastes from memory after archiving to ${archiveResult.filename}`);
        
        res.json({ 
            success: true, 
            message: `Cleared ${count} pastes and archived to ${archiveResult.filename}`,
            count: count,
            archived: true,
            archiveFile: archiveResult.filename
        });
    } catch (error) {
        console.error('Clear pastes error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to clear pastes',
            error: error.message
        });
    }
});

// Get list of archive files (protected)
app.get('/api/archives', requireArchiveAuth, async (req, res) => {
    try {
        const archiveDir = path.join(__dirname, 'archives');
        
        try {
            await fs.access(archiveDir);
        } catch {
            return res.json({ archives: [] });
        }

        const files = await fs.readdir(archiveDir);
        const archiveFiles = files
            .filter(file => file.endsWith('.json') && file.startsWith('pastes-archive-'))
            .map(async (file) => {
                const filepath = path.join(archiveDir, file);
                const stats = await fs.stat(filepath);
                
                // Try to read the file to get metadata
                try {
                    const content = await fs.readFile(filepath, 'utf8');
                    const data = JSON.parse(content);
                    return {
                        filename: file,
                        size: stats.size,
                        created: stats.birthtime,
                        modified: stats.mtime,
                        archivedAt: data.archivedAt,
                        totalPastes: data.totalPastes
                    };
                } catch {
                    return {
                        filename: file,
                        size: stats.size,
                        created: stats.birthtime,
                        modified: stats.mtime,
                        archivedAt: null,
                        totalPastes: null
                    };
                }
            });

        const archives = await Promise.all(archiveFiles);
        archives.sort((a, b) => new Date(b.created) - new Date(a.created));

        res.json({ archives });
    } catch (error) {
        console.error('List archives error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to list archives',
            error: error.message
        });
    }
});

// Download archive file (protected)
app.get('/api/archives/:filename/download', requireArchiveAuth, async (req, res) => {
    try {
        const filename = req.params.filename;
        
        // Validate filename to prevent directory traversal
        if (!filename.match(/^pastes-archive-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.json$/)) {
            return res.status(400).json({ error: 'Invalid archive filename' });
        }
        
        const filepath = path.join(__dirname, 'archives', filename);
        
        // Check if file exists
        try {
            await fs.access(filepath);
        } catch {
            return res.status(404).json({ error: 'Archive file not found' });
        }
        
        // Set headers for download
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache');
        
        // Send file
        res.sendFile(filepath);
    } catch (error) {
        console.error('Archive download error:', error);
        res.status(500).json({ error: 'Failed to download archive' });
    }
});

// Debug endpoint to check archive file content (protected)
app.get('/api/archives/:filename/content', requireArchiveAuth, async (req, res) => {
    try {
        const filename = req.params.filename;
        
        // Validate filename
        if (!filename.match(/^pastes-archive-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.json$/)) {
            return res.status(400).json({ error: 'Invalid archive filename' });
        }
        
        const filepath = path.join(__dirname, 'archives', filename);
        
        // Check if file exists and read content
        try {
            const content = await fs.readFile(filepath, 'utf8');
            const data = JSON.parse(content);
            res.json(data);
        } catch (error) {
            if (error.code === 'ENOENT') {
                return res.status(404).json({ error: 'Archive file not found' });
            }
            throw error;
        }
    } catch (error) {
        console.error('Archive content error:', error);
        res.status(500).json({ error: 'Failed to read archive content' });
    }
});

// Serve archives page (with auth check)
app.get('/archives', (req, res) => {
    if (req.session && req.session.archiveAuthenticated) {
        res.sendFile(path.join(__dirname, 'public', 'archives.html'));
    } else {
        res.sendFile(path.join(__dirname, 'public', 'login.html'));
    }
});

// Serve paste view page - make sure this comes after static files
app.get('/paste/:id', (req, res) => {
    // Validate that this looks like a UUID and not a static file
    const id = req.params.id;
    if (id.includes('.') || id.length < 10) {
        return res.status(404).send('Not found');
    }
    res.sendFile(path.join(__dirname, 'public', 'view.html'));
});

// Serve file view page
app.get('/file/:id', (req, res) => {
    // Validate that this looks like a UUID and not a static file
    const id = req.params.id;
    if (id.includes('.') || id.length < 10) {
        return res.status(404).send('Not found');
    }
    res.sendFile(path.join(__dirname, 'public', 'view.html'));
});

// Catch-all for undefined routes
app.use('*', (req, res) => {
    console.log(`404 - Route not found: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ 
        error: 'Route not found',
        method: req.method,
        path: req.originalUrl
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ 
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
});

// Initialize and start server
ensureUploadsInitialized().then(() => {
    app.listen(PORT, () => {
        console.log(`Pastebin server running on http://localhost:${PORT}`);
        console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
}).catch(() => {
    // Even if initialization fails, attempt to start server
    app.listen(PORT, () => {
        console.log(`Pastebin server running on http://localhost:${PORT}`);
        console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
});
