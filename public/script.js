// Main page JavaScript functionality

class PastebinApp {
    constructor() {
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadRecentPastes();
        this.setupFileUpload();
    }

    bindEvents() {
        // Form elements
        const createBtn = document.getElementById('createPaste');
        const clearBtn = document.getElementById('clearContent');
        const copyUrlBtn = document.getElementById('copyUrl');
        const viewPasteBtn = document.getElementById('viewPaste');
        const createAnotherBtn = document.getElementById('createAnother');
        const clearRecentBtn = document.getElementById('clearRecent');

        // Tab elements
        const textTab = document.getElementById('textTab');
        const fileTab = document.getElementById('fileTab');

        // File upload elements
        const uploadBtn = document.getElementById('uploadFile');
        const clearFileBtn = document.getElementById('clearFile');

        // Event listeners
        createBtn.addEventListener('click', () => this.createPaste());
        clearBtn.addEventListener('click', () => this.clearForm());
        copyUrlBtn.addEventListener('click', () => this.copyUrl());
        viewPasteBtn.addEventListener('click', () => this.viewPaste());
        createAnotherBtn.addEventListener('click', () => this.createAnother());
        clearRecentBtn.addEventListener('click', () => this.clearRecentPastes());

        // Tab switching
        textTab.addEventListener('click', () => this.switchTab('text'));
        fileTab.addEventListener('click', () => this.switchTab('file'));

        // File upload
        uploadBtn.addEventListener('click', () => this.uploadFile());
        clearFileBtn.addEventListener('click', () => this.clearFile());

        // Enter key in title field should focus content
        document.getElementById('title').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                document.getElementById('content').focus();
            }
        });

        // Ctrl+Enter to create paste
        document.getElementById('content').addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'Enter') {
                e.preventDefault();
                this.createPaste();
            }
        });
    }

    async createPaste() {
        const title = document.getElementById('title').value.trim();
        const content = document.getElementById('content').value.trim();

        if (!content) {
            this.showError('Please enter some content to paste.');
            return;
        }

        const createBtn = document.getElementById('createPaste');
        const originalText = createBtn.textContent;
        createBtn.disabled = true;
        createBtn.textContent = 'Creating...';

        try {
            const response = await fetch('/api/paste', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ title, content }),
            });

            const data = await response.json();

            if (response.ok) {
                this.showResult(data);
                this.loadRecentPastes(); // Refresh recent pastes
            } else {
                this.showError(data.error || 'Failed to create paste');
            }
        } catch (error) {
            this.showError('Network error. Please try again.');
        } finally {
            createBtn.disabled = false;
            createBtn.textContent = originalText;
        }
    }

    clearForm() {
        document.getElementById('title').value = '';
        document.getElementById('content').value = '';
        document.getElementById('content').focus();
        this.hideResult();
    }

    showResult(data) {
        const resultDiv = document.getElementById('result');
        const urlInput = document.getElementById('pasteUrl');
        
        urlInput.value = data.url;
        this.currentPasteId = data.id;
        
        resultDiv.classList.remove('hidden');
        document.querySelector('.paste-form').style.opacity = '0.7';
        
        // Scroll to result
        resultDiv.scrollIntoView({ behavior: 'smooth' });
    }

    hideResult() {
        document.getElementById('result').classList.add('hidden');
        document.querySelector('.paste-form').style.opacity = '1';
        this.currentPasteId = null;
    }

    async copyUrl() {
        const urlInput = document.getElementById('pasteUrl');
        const copyBtn = document.getElementById('copyUrl');
        
        try {
            await navigator.clipboard.writeText(urlInput.value);
            const originalText = copyBtn.textContent;
            copyBtn.textContent = 'Copied!';
            copyBtn.style.background = '#28a745';
            
            setTimeout(() => {
                copyBtn.textContent = originalText;
                copyBtn.style.background = '';
            }, 2000);
        } catch (error) {
            // Fallback for older browsers
            urlInput.select();
            document.execCommand('copy');
            this.showNotification('URL copied to clipboard!');
        }
    }

    viewPaste() {
        if (this.currentPasteId) {
            // Check if this is a file or text paste by looking at the current tab
            const fileTab = document.getElementById('fileTab');
            if (fileTab.classList.contains('active')) {
                // It's a file, open the file URL
                window.open(`/file/${this.currentPasteId}`, '_blank');
            } else {
                // It's a text paste, open the paste URL
                window.open(`/paste/${this.currentPasteId}`, '_blank');
            }
        }
    }

    createAnother() {
        this.clearForm();
    }

    async clearRecentPastes() {
        // Show confirmation dialog
        if (!confirm('Are you sure you want to clear all recent pastes? This action cannot be undone.')) {
            return;
        }

        const clearBtn = document.getElementById('clearRecent');
        const originalText = clearBtn.textContent;
        clearBtn.disabled = true;
        clearBtn.textContent = 'Clearing...';

        try {
            const response = await fetch('/api/pastes', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                },
            });

            const data = await response.json();

            if (response.ok) {
                if (data.archived) {
                    this.showNotification(`Cleared ${data.count} pastes and archived to ${data.archiveFile}!`);
                } else {
                    this.showNotification(`Cleared ${data.count} pastes successfully!`);
                }
                this.loadRecentPastes(); // Refresh the list
            } else {
                this.showError(data.error || 'Failed to clear pastes');
            }
        } catch (error) {
            this.showError('Network error. Please try again.');
        } finally {
            clearBtn.disabled = false;
            clearBtn.textContent = originalText;
        }
    }

    async loadRecentPastes() {
        try {
            const response = await fetch('/api/pastes');
            const pastes = await response.json();
            
            const recentList = document.getElementById('recentList');
            
            if (pastes.length === 0) {
                recentList.innerHTML = '<p style="color: #666; text-align: center;">No recent pastes yet.</p>';
                return;
            }

            recentList.innerHTML = pastes.map(paste => {
                const url = paste.type === 'file' ? `/file/${paste.id}` : `/paste/${paste.id}`;
                const fileSize = paste.type === 'file' ? ` • ${this.formatFileSize(paste.size)}` : '';
                return `
                    <a href="${url}" class="paste-item">
                        <div class="paste-item-title">
                            ${paste.type === 'file' ? '📁 ' : ''}${this.escapeHtml(paste.title)}
                        </div>
                        <div class="paste-item-meta">
                            ${this.formatDate(paste.createdAt)} • ${paste.views} views${fileSize}
                        </div>
                        <div class="paste-item-preview">${this.escapeHtml(paste.preview)}</div>
                    </a>
                `;
            }).join('');
        } catch (error) {
            console.error('Failed to load recent pastes:', error);
        }
    }

    showError(message) {
        // Create or update error notification
        let errorDiv = document.querySelector('.error-notification');
        if (!errorDiv) {
            errorDiv = document.createElement('div');
            errorDiv.className = 'error-notification';
            errorDiv.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: #dc3545;
                color: white;
                padding: 15px 20px;
                border-radius: 8px;
                box-shadow: 0 4px 6px rgba(0,0,0,0.1);
                z-index: 1000;
                max-width: 300px;
                font-weight: 500;
            `;
            document.body.appendChild(errorDiv);
        }
        
        errorDiv.textContent = message;
        errorDiv.style.display = 'block';
        
        setTimeout(() => {
            errorDiv.style.display = 'none';
        }, 5000);
    }

    showNotification(message) {
        // Create success notification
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

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins} minutes ago`;
        if (diffHours < 24) return `${diffHours} hours ago`;
        if (diffDays < 7) return `${diffDays} days ago`;
        
        return date.toLocaleDateString();
    }

    // Tab switching functionality
    switchTab(tab) {
        const textTab = document.getElementById('textTab');
        const fileTab = document.getElementById('fileTab');
        const textForm = document.getElementById('textPasteForm');
        const fileForm = document.getElementById('fileUploadForm');

        if (tab === 'text') {
            textTab.classList.add('active');
            fileTab.classList.remove('active');
            textForm.classList.remove('hidden');
            fileForm.classList.add('hidden');
        } else {
            fileTab.classList.add('active');
            textTab.classList.remove('active');
            fileForm.classList.remove('hidden');
            textForm.classList.add('hidden');
        }
    }

    // File upload setup
    setupFileUpload() {
        const fileInput = document.getElementById('fileInput');
        const fileInfo = document.getElementById('fileInfo');
        const uploadBtn = document.getElementById('uploadFile');

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.displayFileInfo(file);
                uploadBtn.disabled = false;
            } else {
                this.hideFileInfo();
                uploadBtn.disabled = true;
            }
        });

        // Drag and drop functionality
        const fileInputContainer = document.querySelector('.file-input-container');
        
        fileInputContainer.addEventListener('dragover', (e) => {
            e.preventDefault();
            fileInputContainer.classList.add('drag-over');
        });

        fileInputContainer.addEventListener('dragleave', (e) => {
            e.preventDefault();
            fileInputContainer.classList.remove('drag-over');
        });

        fileInputContainer.addEventListener('drop', (e) => {
            e.preventDefault();
            fileInputContainer.classList.remove('drag-over');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                fileInput.files = files;
                const file = files[0];
                this.displayFileInfo(file);
                uploadBtn.disabled = false;
            }
        });
    }

    displayFileInfo(file) {
        const fileInfo = document.getElementById('fileInfo');
        const fileName = fileInfo.querySelector('.file-name');
        const fileSize = fileInfo.querySelector('.file-size');

        fileName.textContent = file.name;
        fileSize.textContent = this.formatFileSize(file.size);
        fileInfo.classList.remove('hidden');
    }

    hideFileInfo() {
        const fileInfo = document.getElementById('fileInfo');
        fileInfo.classList.add('hidden');
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    async uploadFile() {
        const fileInput = document.getElementById('fileInput');
        const file = fileInput.files[0];

        if (!file) {
            this.showError('Please select a file to upload.');
            return;
        }

        // Check file size (10MB limit)
        if (file.size > 10 * 1024 * 1024) {
            this.showError('File size must be less than 10MB.');
            return;
        }

        const uploadBtn = document.getElementById('uploadFile');
        const originalText = uploadBtn.textContent;
        uploadBtn.disabled = true;
        uploadBtn.textContent = 'Uploading...';

        try {
            const formData = new FormData();
            formData.append('file', file);

            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData,
            });

            const data = await response.json();

            if (response.ok) {
                this.showFileResult(data);
                this.loadRecentPastes(); // Refresh recent pastes
            } else {
                this.showError(data.error || 'Failed to upload file');
            }
        } catch (error) {
            this.showError('Network error. Please try again.');
        } finally {
            uploadBtn.disabled = false;
            uploadBtn.textContent = originalText;
        }
    }

    showFileResult(data) {
        const resultDiv = document.getElementById('result');
        const urlInput = document.getElementById('pasteUrl');
        
        // Update result content for file upload
        resultDiv.querySelector('h3').textContent = 'File Uploaded Successfully!';
        
        urlInput.value = data.url;
        this.currentPasteId = data.id;
        
        resultDiv.classList.remove('hidden');
        document.querySelector('.file-upload-form').style.opacity = '0.7';
        
        // Scroll to result
        resultDiv.scrollIntoView({ behavior: 'smooth' });
    }

    clearFile() {
        const fileInput = document.getElementById('fileInput');
        const uploadBtn = document.getElementById('uploadFile');
        
        fileInput.value = '';
        uploadBtn.disabled = true;
        this.hideFileInfo();
        this.hideResult();
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PastebinApp();
});
