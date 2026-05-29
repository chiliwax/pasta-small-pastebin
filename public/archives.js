// Archives page JavaScript functionality

class ArchivesViewer {
    constructor() {
        this.init();
    }

    init() {
        this.checkAuth();
        this.bindEvents();
        this.loadArchives();
    }

    bindEvents() {
        // Add logout button to header if it doesn't exist
        const header = document.querySelector('header p');
        if (header && !document.getElementById('logoutBtn')) {
            header.innerHTML = `
                Archived pastes 
                <button id="logoutBtn" class="btn btn-secondary btn-small" style="margin-left: 1rem;">
                    🚪 Logout
                </button>
            `;
            
            document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
        }
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/status', {
                credentials: 'include'
            });
            const data = await response.json();
            
            if (!data.authenticated) {
                window.location.href = '/archives'; // Will redirect to login
                return;
            }
        } catch (error) {
            console.error('Auth check failed:', error);
        }
    }

    async logout() {
        try {
            await fetch('/api/auth/logout', { 
                method: 'POST',
                credentials: 'include'
            });
            window.location.href = '/';
        } catch (error) {
            console.error('Logout failed:', error);
            window.location.href = '/';
        }
    }

    async loadArchives() {
        const loadingDiv = document.getElementById('loading');
        const archivesListDiv = document.getElementById('archivesList');
        const noArchivesDiv = document.getElementById('noArchives');

        try {
            const response = await fetch('/api/archives', {
                credentials: 'include'
            });
            
            if (!response.ok) {
                throw new Error('Failed to load archives');
            }

            const data = await response.json();
            
            loadingDiv.classList.add('hidden');
            
            if (data.archives.length === 0) {
                noArchivesDiv.classList.remove('hidden');
                return;
            }

            this.displayArchives(data.archives);
            archivesListDiv.classList.remove('hidden');
            
        } catch (error) {
            console.error('Error loading archives:', error);
            loadingDiv.classList.add('hidden');
            this.showError('Failed to load archives');
        }
    }

    displayArchives(archives) {
        const archivesListDiv = document.getElementById('archivesList');
        
        archivesListDiv.innerHTML = archives.map(archive => `
            <div class="archive-item">
                <div class="archive-header">
                    <h3 class="archive-filename">${this.escapeHtml(archive.filename)}</h3>
                    <div class="archive-meta">
                        <span class="archive-date">${this.formatDate(archive.archivedAt || archive.created)}</span>
                        <span class="archive-count">${archive.totalPastes || 'Unknown'} pastes</span>
                        <span class="archive-size">${this.formatFileSize(archive.size)}</span>
                    </div>
                </div>
                <div class="archive-actions">
                    <button class="btn btn-secondary btn-small" onclick="archivesViewer.downloadArchive('${archive.filename}')">
                        💾 Download
                    </button>
                </div>
            </div>
        `).join('');
    }

    async downloadArchive(filename) {
        try {
            this.showNotification('Preparing download...');
            
            // Fetch the file content
            const response = await fetch(`/api/archives/${filename}/download`, {
                credentials: 'include'
            });
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            // Get the file as blob
            const blob = await response.blob();
            
            // Create download link
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Clean up
            window.URL.revokeObjectURL(url);
            
            this.showNotification(`Downloaded ${filename} successfully!`);
        } catch (error) {
            console.error('Download error:', error);
            this.showError(`Failed to download archive: ${error.message}`);
        }
    }

    formatDate(dateString) {
        if (!dateString) return 'Unknown date';
        
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Yesterday';
        if (diffDays < 7) return `${diffDays} days ago`;
        
        return date.toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showError(message) {
        const errorDiv = document.createElement('div');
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
        errorDiv.textContent = message;
        document.body.appendChild(errorDiv);
        
        setTimeout(() => {
            errorDiv.remove();
        }, 5000);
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

// Initialize the archives viewer when DOM is loaded
let archivesViewer;
document.addEventListener('DOMContentLoaded', () => {
    archivesViewer = new ArchivesViewer();
});
