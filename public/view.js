// View paste page JavaScript functionality

class PasteViewer {
    constructor() {
        this.pasteId = this.extractPasteId();
        this.init();
    }

    extractPasteId() {
        const path = window.location.pathname;
        const pasteMatch = path.match(/\/paste\/(.+)$/);
        const fileMatch = path.match(/\/file\/(.+)$/);
        return pasteMatch ? pasteMatch[1] : (fileMatch ? fileMatch[1] : null);
    }

    init() {
        if (!this.pasteId) {
            this.showNotFound();
            return;
        }

        this.bindEvents();
        this.loadPaste();
    }

    bindEvents() {
        const copyContentBtn = document.getElementById('copyContent');
        const downloadBtn = document.getElementById('downloadPaste');
        const shareBtn = document.getElementById('shareUrl');

        copyContentBtn.addEventListener('click', () => this.copyContent());
        downloadBtn.addEventListener('click', () => this.downloadPaste());
        shareBtn.addEventListener('click', () => this.shareUrl());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                switch(e.key) {
                    case 'c':
                        if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
                            e.preventDefault();
                            this.copyContent();
                        }
                        break;
                    case 's':
                        e.preventDefault();
                        this.downloadPaste();
                        break;
                    case 'u':
                        e.preventDefault();
                        this.shareUrl();
                        break;
                }
            }
        });
    }

    async loadPaste() {
        const loadingDiv = document.getElementById('loading');
        const contentDiv = document.getElementById('pasteContent');
        const notFoundDiv = document.getElementById('notFound');

        try {
            // Try to load as text paste first
            let response = await fetch(`/api/paste/${this.pasteId}`);
            let isFile = false;
            
            if (response.status === 404) {
                // Try to load as file
                response = await fetch(`/api/file/${this.pasteId}`);
                isFile = true;
                
                if (response.status === 404) {
                    this.showNotFound();
                    return;
                }
            }

            if (!response.ok) {
                throw new Error('Failed to load content');
            }

            const data = await response.json();
            this.displayContent(data, isFile);
            
            loadingDiv.classList.add('hidden');
            contentDiv.classList.remove('hidden');
            
        } catch (error) {
            console.error('Error loading content:', error);
            loadingDiv.classList.add('hidden');
            notFoundDiv.classList.remove('hidden');
        }
    }

    displayContent(data, isFile) {
        // Update page title
        const title = isFile ? data.originalName : data.title;
        document.title = `${title} - Simple Pastebin`;
        
        // Display content information
        document.getElementById('pasteTitle').textContent = title;
        document.getElementById('pasteDate').textContent = this.formatDate(data.createdAt);
        
        if (isFile) {
            const viewsText = `${data.views} views • ${this.formatFileSize(data.size)}`;
            const contentText = `📁 File: ${data.originalName}\nSize: ${this.formatFileSize(data.size)}\nType: ${data.mimetype}\n\nClick the Download button to download this file.`;
            
            document.getElementById('pasteViews').textContent = viewsText;
            document.getElementById('contentDisplay').textContent = contentText;
        } else {
            document.getElementById('pasteViews').textContent = `${data.views} views`;
            document.getElementById('contentDisplay').textContent = data.content;
        }
        
        // Store data for other functions
        this.contentData = data;
        this.isFile = isFile;
    }

    showNotFound() {
        document.getElementById('loading').classList.add('hidden');
        document.getElementById('notFound').classList.remove('hidden');
        document.title = 'Paste Not Found - Simple Pastebin';
    }

    async copyContent() {
        if (!this.contentData) return;

        const copyBtn = document.getElementById('copyContent');
        const originalText = copyBtn.textContent;

        try {
            if (this.isFile) {
                // For files, copy the download URL
                const downloadUrl = `${window.location.origin}/download/${this.pasteId}`;
                await navigator.clipboard.writeText(downloadUrl);
                copyBtn.textContent = 'URL Copied!';
            } else {
                // For text pastes, copy the content
                await navigator.clipboard.writeText(this.contentData.content);
                copyBtn.textContent = 'Copied!';
            }
            
            copyBtn.style.background = '#28a745';
            
            setTimeout(() => {
                copyBtn.textContent = originalText;
                copyBtn.style.background = '';
            }, 2000);
            
        } catch (error) {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            if (this.isFile) {
                textArea.value = `${window.location.origin}/download/${this.pasteId}`;
            } else {
                textArea.value = this.contentData.content;
            }
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            
            this.showNotification(this.isFile ? 'Download URL copied to clipboard!' : 'Content copied to clipboard!');
        }
    }

    downloadPaste() {
        if (!this.contentData) {
            return;
        }

        if (this.isFile) {
            // For files, redirect to download URL
            const downloadUrl = `/download/${this.pasteId}`;
            window.location.href = downloadUrl;
        } else {
            // For text pastes, create a blob and download
            const filename = this.sanitizeFilename(this.contentData.title) + '.txt';
            const blob = new Blob([this.contentData.content], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            this.showNotification('Paste downloaded!');
        }
    }

    async shareUrl() {
        const currentUrl = window.location.href;
        const shareBtn = document.getElementById('shareUrl');
        const originalText = shareBtn.textContent;

        try {
            if (navigator.share) {
                // Use Web Share API if available
                const title = this.isFile ? this.contentData.originalName : this.contentData.title;
                const text = this.isFile ? 'Check out this file' : 'Check out this paste';
                await navigator.share({
                    title: title,
                    text: text,
                    url: currentUrl
                });
            } else {
                // Fallback to clipboard
                await navigator.clipboard.writeText(currentUrl);
                shareBtn.textContent = 'Copied!';
                shareBtn.style.background = '#28a745';
                
                setTimeout(() => {
                    shareBtn.textContent = originalText;
                    shareBtn.style.background = '';
                }, 2000);
            }
        } catch (error) {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = currentUrl;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            
            this.showNotification('URL copied to clipboard!');
        }
    }

    sanitizeFilename(filename) {
        // Handle undefined or null filename
        if (!filename) {
            return 'untitled';
        }
        
        // Remove or replace invalid filename characters
        return filename
            .replace(/[<>:"/\\|?*]/g, '-')
            .replace(/\s+/g, '_')
            .substring(0, 100) // Limit length
            || 'untitled';
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        const options = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        };
        return date.toLocaleDateString(undefined, options);
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    showNotification(message) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #28a745;
            color: white;
            padding: 15px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            z-index: 1000;
            max-width: 300px;
            font-weight: 500;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }
}

// Initialize the paste viewer when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PasteViewer();
});
