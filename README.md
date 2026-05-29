# Simple Pastebin

A clean, modern pastebin application that allows you to store and share text snippets easily.

## Features

- 📝 **Create Pastes**: Store text content with optional titles
- 🔗 **Share URLs**: Each paste gets a unique URL for sharing
- 📋 **Copy Content**: One-click copying of paste content and URLs
- 📥 **Download**: Download pastes as text files
- 📱 **Responsive Design**: Works on desktop, tablet, and mobile
- ⚡ **Real-time**: Recent pastes are displayed on the homepage
- 🔍 **View Counter**: Track how many times a paste has been viewed

## Quick Start

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start the Server**:
   ```bash
   npm start
   ```

3. **Open in Browser**:
   Navigate to `http://localhost:3000`

## How to Use

### Creating a Paste
1. Visit the homepage
2. Optionally add a title for your paste
3. Paste or type your content in the text area
4. Click "Create Paste" or use `Ctrl+Enter`
5. Copy the generated URL to share with others

### Viewing a Paste
- Click on any paste URL to view its content
- Use the "Copy Content" button to copy the text
- Download the paste as a text file
- Share the URL with others

### Keyboard Shortcuts
- `Ctrl+Enter`: Create paste (on homepage)
- `Ctrl+C`: Copy content (on paste view page)
- `Ctrl+S`: Download paste (on paste view page)
- `Ctrl+U`: Copy URL (on paste view page)

## API Endpoints

The application provides a simple REST API:

- `POST /api/paste` - Create a new paste
- `GET /api/paste/:id` - Retrieve a paste by ID
- `GET /api/pastes` - Get recent pastes

### Example API Usage

**Create a paste:**
```bash
curl -X POST -H "Content-Type: application/json" \
  -d '{"title":"My Paste","content":"Hello World!"}' \
  http://localhost:3000/api/paste
```

**Retrieve a paste:**
```bash
curl http://localhost:3000/api/paste/PASTE_ID
```

## Development

For development with auto-restart:
```bash
npm run dev
```

## Technology Stack

- **Backend**: Node.js with Express
- **Frontend**: Vanilla HTML, CSS, and JavaScript
- **Storage**: In-memory (for simplicity)
- **Styling**: Modern CSS with gradients and animations

## Production Notes

This application uses in-memory storage for simplicity. For production use, consider:

- Adding a persistent database (MongoDB, PostgreSQL, etc.)
- Implementing user authentication
- Adding paste expiration
- Rate limiting for API endpoints
- HTTPS support
- Environment-based configuration

## License

MIT License - feel free to use and modify as needed.
