class MarkdownEditor {
    constructor() {
        this.editor = document.getElementById('editor');
        this.preview = document.getElementById('preview');
        this.wordCount = document.getElementById('word-count');
        this.resizer = document.getElementById('resizer');
        this.editorPane = document.getElementById('editor-pane');
        this.previewPane = document.getElementById('preview-pane');
        this.editorContainer = document.getElementById('editor-container');
        this.themeToggle = document.getElementById('theme-toggle');
        this.codeThemeSelect = document.getElementById('code-theme');
        this.snapshotBtn = document.getElementById('snapshot-btn');
        this.exportHtmlBtn = document.getElementById('export-html');
        this.exportTextBtn = document.getElementById('export-text');
        this.snapshotModal = document.getElementById('snapshot-modal');
        this.snapshotList = document.getElementById('snapshot-list');
        this.closeModalBtn = document.getElementById('close-modal');
        this.toast = document.getElementById('toast');
        this.viewToggle = document.getElementById('view-toggle');

        this.autoSaveInterval = 30000;
        this.snapshots = [];
        this.currentTheme = 'light';
        this.currentCodeTheme = 'github';
        this.isDragging = false;
        this.isMobile = window.innerWidth <= 768;
        this.mobileViewMode = 'split';
        this.editorHeightPercent = 50;

        this.init();
    }

    init() {
        this.loadPreferences();
        this.renderMarkdown();
        this.setupEventListeners();
        this.startAutoSave();
        this.updateWordCount();
        this.checkMobile();
    }

    loadPreferences() {
        const savedTheme = localStorage.getItem('markdown-editor-theme');
        if (savedTheme) {
            this.currentTheme = savedTheme;
            this.applyTheme();
        }

        const savedCodeTheme = localStorage.getItem('markdown-editor-code-theme');
        if (savedCodeTheme) {
            this.currentCodeTheme = savedCodeTheme;
            this.codeThemeSelect.value = savedCodeTheme;
            this.applyCodeTheme();
        }

        const savedContent = localStorage.getItem('markdown-editor-content');
        if (savedContent) {
            this.editor.value = savedContent;
        }

        const savedSnapshots = localStorage.getItem('markdown-editor-snapshots');
        if (savedSnapshots) {
            this.snapshots = JSON.parse(savedSnapshots);
        }

        const savedEditorWidth = localStorage.getItem('markdown-editor-width');
        if (savedEditorWidth && !this.isMobile) {
            this.editorPane.style.flexGrow = parseFloat(savedEditorWidth);
            this.editorPane.style.flexShrink = 0;
            this.previewPane.style.flexGrow = 100 - parseFloat(savedEditorWidth);
            this.previewPane.style.flexShrink = 0;
        }

        const savedMobileHeight = localStorage.getItem('markdown-editor-mobile-height');
        if (savedMobileHeight) {
            this.editorHeightPercent = parseFloat(savedMobileHeight);
        }

        const savedMobileViewMode = localStorage.getItem('markdown-editor-mobile-view-mode');
        if (savedMobileViewMode && ['split', 'editor', 'preview'].includes(savedMobileViewMode)) {
            this.mobileViewMode = savedMobileViewMode;
        }
    }

    savePreferences() {
        localStorage.setItem('markdown-editor-theme', this.currentTheme);
        localStorage.setItem('markdown-editor-code-theme', this.currentCodeTheme);
        localStorage.setItem('markdown-editor-content', this.editor.value);
        localStorage.setItem('markdown-editor-snapshots', JSON.stringify(this.snapshots));
    }

    applyTheme() {
        document.documentElement.setAttribute('data-theme', this.currentTheme);
        this.themeToggle.textContent = this.currentTheme === 'dark' ? '☀️' : '🌙';
    }

    applyCodeTheme() {
        const hljsTheme = document.getElementById('hljs-theme');
        const themeMap = {
            'github': 'github',
            'github-dark': 'github-dark',
            'monokai': 'monokai',
            'dracula': 'dracula',
            'nord': 'nord'
        };
        const themeName = themeMap[this.currentCodeTheme] || 'github';
        hljsTheme.href = `https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/${themeName}.min.css`;
        
        if (this.editor.value) {
            this.renderMarkdown();
        }
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.applyTheme();
        this.savePreferences();
        this.showToast(`已切换到${this.currentTheme === 'dark' ? '暗' : '明'}色主题`, 'success');
    }

    changeCodeTheme(theme) {
        this.currentCodeTheme = theme;
        this.applyCodeTheme();
        this.savePreferences();
        this.showToast(`已切换代码主题: ${theme}`, 'info');
    }

    renderMarkdown() {
        const text = this.editor.value;
        this.preview.innerHTML = this.parseMarkdown(text);
        this.highlightCodeBlocks();
        this.updateWordCount();
    }

    parseMarkdown(text) {
        let html = text;

        html = html.replace(/^###### (.*$)/gim, '<h6>$1</h6>');
        html = html.replace(/^##### (.*$)/gim, '<h5>$1</h5>');
        html = html.replace(/^#### (.*$)/gim, '<h4>$1</h4>');
        html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
        html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

        html = html.replace(/^\*\*\*(.*?)\*\*\*$/gim, '<hr>');
        html = html.replace(/^---(.*?)$/gim, '<hr>');
        html = html.replace(/^___(.*?)$/gim, '<hr>');

        html = html.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
        html = html.replace(/___(.*?)___/g, '<strong><em>$1</em></strong>');
        html = html.replace(/__(.*?)__/g, '<strong>$1</strong>');
        html = html.replace(/_(.*?)_/g, '<em>$1</em>');

        html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

        html = this.parseCodeBlocks(html);

        html = this.parseTables(html);

        html = this.parseLists(html);

        html = html.replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>');
        html = html.replace(/(<blockquote>.*?<\/blockquote>)/s, match => {
            return match.replace(/<\/blockquote>\s*<blockquote>/g, '<br>');
        });

        html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">');

        html = html.replace(/\[([^\]]*)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>');

        html = html.replace(/^([^#<\s].*)$/gim, '<p>$1</p>');

        html = html.replace(/(<\/h[1-6]>|<\/blockquote>|<\/ul>|<\/ol>|<\/table>|<\/pre>|<hr>)\s*<p>/g, '$1');
        html = html.replace(/<\/p>\s*(<h[1-6]|<blockquote>|<ul>|<ol>|<table>|<pre>|<hr>)/g, '</p>$1');

        return html;
    }

    parseCodeBlocks(html) {
        const codeBlockRegex = /```(\w+)?\s*([\s\S]*?)```/g;
        let match;
        const matches = [];

        while ((match = codeBlockRegex.exec(html)) !== null) {
            matches.push({
                full: match[0],
                language: match[1] || 'text',
                code: match[2].trim()
            });
        }

        matches.forEach((m, index) => {
            const codeHtml = `<pre><code class="language-${m.language}">${this.escapeHtml(m.code)}</code></pre>`;
            html = html.replace(m.full, codeHtml);
        });

        return html;
    }

    parseTables(html) {
        const tableRegex = /(\|.+\|(\r?\n)){2,}/g;
        let match;
        const matches = [];

        while ((match = tableRegex.exec(html)) !== null) {
            matches.push(match[0]);
        }

        matches.forEach((tableText, index) => {
            const lines = tableText.trim().split('\n').filter(line => line.trim());
            let tableHtml = '<table>';

            if (lines.length >= 2) {
                const headerCells = this.parseTableRow(lines[0]);
                tableHtml += '<thead><tr>';
                headerCells.forEach(cell => {
                    tableHtml += `<th>${cell.trim()}</th>`;
                });
                tableHtml += '</tr></thead>';

                tableHtml += '<tbody>';
                for (let i = 2; i < lines.length; i++) {
                    const cells = this.parseTableRow(lines[i]);
                    tableHtml += '<tr>';
                    cells.forEach(cell => {
                        tableHtml += `<td>${cell.trim()}</td>`;
                    });
                    tableHtml += '</tr>';
                }
                tableHtml += '</tbody>';
            }

            tableHtml += '</table>';
            html = html.replace(tableText, tableHtml);
        });

        return html;
    }

    parseTableRow(row) {
        return row.split('|').filter(cell => cell.trim() !== '');
    }

    parseLists(html) {
        const ulRegex = /(^(\s*[-*+] .+$(\r?\n)?))+/gm;
        let match;
        const matches = [];

        while ((match = ulRegex.exec(html)) !== null) {
            matches.push({
                text: match[0],
                type: 'ul'
            });
        }

        const olRegex = /(^(\s*\d+\. .+$(\r?\n)?))+/gm;
        while ((match = olRegex.exec(html)) !== null) {
            matches.push({
                text: match[0],
                type: 'ol'
            });
        }

        matches.forEach(list => {
            const lines = list.text.trim().split('\n').filter(line => line.trim());
            let listHtml = `<${list.type}>`;

            lines.forEach(line => {
                const itemMatch = line.match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
                if (itemMatch) {
                    listHtml += `<li>${itemMatch[2]}</li>`;
                }
            });

            listHtml += `</${list.type}>`;
            html = html.replace(list.text, listHtml);
        });

        return html;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    highlightCodeBlocks() {
        const codeBlocks = this.preview.querySelectorAll('pre code');
        codeBlocks.forEach((block, index) => {
            setTimeout(() => {
                hljs.highlightElement(block);
            }, index * 50);
        });
    }

    updateWordCount() {
        const text = this.editor.value;
        const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
        const englishWords = (text.match(/[a-zA-Z]+/g) || []).length;
        const totalChars = text.length;
        
        this.wordCount.textContent = `字数: ${chineseChars + englishWords} (字符: ${totalChars})`;
    }

    startAutoSave() {
        setInterval(() => {
            this.saveSnapshot();
        }, this.autoSaveInterval);
    }

    saveSnapshot() {
        const content = this.editor.value;
        if (!content.trim()) return;

        const timestamp = new Date().toISOString();
        const snapshot = {
            id: Date.now(),
            content: content,
            timestamp: timestamp,
            preview: content.substring(0, 100) + (content.length > 100 ? '...' : '')
        };

        this.snapshots.unshift(snapshot);

        if (this.snapshots.length > 20) {
            this.snapshots = this.snapshots.slice(0, 20);
        }

        this.savePreferences();
        this.showToast('自动保存成功', 'success');
    }

    showSnapshotModal() {
        this.renderSnapshotList();
        this.snapshotModal.classList.add('show');
    }

    hideSnapshotModal() {
        this.snapshotModal.classList.remove('show');
    }

    renderSnapshotList() {
        if (this.snapshots.length === 0) {
            this.snapshotList.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: 20px;">暂无历史版本</p>';
            return;
        }

        let html = '';
        this.snapshots.forEach((snapshot, index) => {
            const date = new Date(snapshot.timestamp);
            const formattedDate = date.toLocaleString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });

            html += `
                <div class="snapshot-item">
                    <div class="snapshot-info">
                        <div class="snapshot-time">${formattedDate}</div>
                        <div class="snapshot-preview">${this.escapeHtml(snapshot.preview)}</div>
                    </div>
                    <div class="snapshot-actions">
                        <button class="btn" onclick="editor.restoreSnapshot(${index})" title="恢复此版本">恢复</button>
                        <button class="btn" onclick="editor.deleteSnapshot(${index})" title="删除此版本">删除</button>
                    </div>
                </div>
            `;
        });

        this.snapshotList.innerHTML = html;
    }

    restoreSnapshot(index) {
        if (index >= 0 && index < this.snapshots.length) {
            const snapshot = this.snapshots[index];
            this.editor.value = snapshot.content;
            this.renderMarkdown();
            this.hideSnapshotModal();
            this.showToast('已恢复到选中的版本', 'success');
        }
    }

    deleteSnapshot(index) {
        if (index >= 0 && index < this.snapshots.length) {
            this.snapshots.splice(index, 1);
            this.savePreferences();
            this.renderSnapshotList();
            this.showToast('已删除选中的版本', 'info');
        }
    }

    handleImagePaste(event) {
        const items = event.clipboardData.items;
        for (let item of items) {
            if (item.type.indexOf('image') !== -1) {
                event.preventDefault();
                const file = item.getAsFile();
                const reader = new FileReader();
                reader.onload = (e) => {
                    const base64Image = e.target.result;
                    const markdownImage = `![粘贴的图片](${base64Image})`;
                    this.insertTextAtCursor(markdownImage);
                    this.showToast('图片已粘贴为 Base64 格式', 'success');
                };
                reader.readAsDataURL(file);
                break;
            }
        }
    }

    insertTextAtCursor(text) {
        const start = this.editor.selectionStart;
        const end = this.editor.selectionEnd;
        const value = this.editor.value;

        this.editor.value = value.substring(0, start) + text + value.substring(end);
        this.editor.selectionStart = this.editor.selectionEnd = start + text.length;
        this.editor.focus();
        this.renderMarkdown();
    }

    exportHtml() {
        const content = this.editor.value;
        if (!content.trim()) {
            this.showToast('没有内容可导出', 'error');
            return;
        }

        const htmlContent = this.preview.innerHTML;
        const fullHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>导出文档</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
            max-width: 800px;
            margin: 0 auto;
            padding: 40px 20px;
            line-height: 1.6;
            color: #24292e;
        }
        h1, h2, h3, h4, h5, h6 { margin-top: 24px; margin-bottom: 16px; font-weight: 600; line-height: 1.25; }
        h1 { font-size: 2em; padding-bottom: 0.3em; border-bottom: 1px solid #e1e4e8; }
        h2 { font-size: 1.5em; padding-bottom: 0.3em; border-bottom: 1px solid #e1e4e8; }
        p { margin-bottom: 16px; }
        ul, ol { margin-bottom: 16px; padding-left: 2em; }
        table { border-collapse: collapse; width: 100%; margin-bottom: 16px; }
        table th, table td { padding: 6px 13px; border: 1px solid #e1e4e8; }
        table th { background-color: #f6f8fa; font-weight: 600; }
        pre { background-color: #f6f8fa; padding: 16px; border-radius: 3px; overflow-x: auto; margin-bottom: 16px; }
        code { font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace; font-size: 85%; background-color: #f6f8fa; padding: 0.2em 0.4em; border-radius: 3px; }
        pre code { padding: 0; background-color: transparent; }
        blockquote { margin: 0 0 16px 0; padding: 0 1em; color: #6a737d; border-left: 0.25em solid #dfe2e5; }
        hr { height: 0.25em; padding: 0; margin: 24px 0; background-color: #e1e4e8; border: 0; }
        img { max-width: 100%; height: auto; }
        a { color: #0366d6; text-decoration: none; }
        a:hover { text-decoration: underline; }
        strong { font-weight: 600; }
        em { font-style: italic; }
    </style>
</head>
<body>
${htmlContent}
</body>
</html>`;

        this.downloadFile(fullHtml, 'document.html', 'text/html');
        this.showToast('HTML 导出成功', 'success');
    }

    exportText() {
        const content = this.editor.value;
        if (!content.trim()) {
            this.showToast('没有内容可导出', 'error');
            return;
        }

        this.downloadFile(content, 'document.txt', 'text/plain');
        this.showToast('纯文本导出成功', 'success');
    }

    downloadFile(content, filename, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    setupResizer() {
        this.resizer.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.isDragging = true;
            this.resizer.classList.add('active');
            document.body.style.cursor = this.isMobile ? 'row-resize' : 'col-resize';
            document.body.style.userSelect = 'none';
        });

        document.addEventListener('mousemove', (e) => {
            if (!this.isDragging) return;

            const container = this.editorContainer;
            const containerRect = container.getBoundingClientRect();

            if (this.isMobile) {
                const y = e.clientY - containerRect.top;
                const height = containerRect.height;
                const percentage = Math.max(20, Math.min(80, (y / height) * 100));
                
                this.editorHeightPercent = percentage;
                this.editorPane.style.flexGrow = percentage;
                this.editorPane.style.flexShrink = 0;
                this.previewPane.style.flexGrow = 100 - percentage;
                this.previewPane.style.flexShrink = 0;
            } else {
                const x = e.clientX - containerRect.left;
                const width = containerRect.width;
                const percentage = Math.max(20, Math.min(80, (x / width) * 100));
                
                this.editorPane.style.flexGrow = percentage;
                this.editorPane.style.flexShrink = 0;
                this.previewPane.style.flexGrow = 100 - percentage;
                this.previewPane.style.flexShrink = 0;
                localStorage.setItem('markdown-editor-width', percentage);
            }
        });

        document.addEventListener('mouseup', () => {
            if (this.isDragging) {
                this.isDragging = false;
                this.resizer.classList.remove('active');
                document.body.style.cursor = '';
                document.body.style.userSelect = '';
                
                if (this.isMobile) {
                    localStorage.setItem('markdown-editor-mobile-height', this.editorHeightPercent);
                }
            }
        });

        this.resizer.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.isDragging = true;
            this.resizer.classList.add('active');
        });

        document.addEventListener('touchmove', (e) => {
            if (!this.isDragging) return;

            const touch = e.touches[0];
            const container = this.editorContainer;
            const containerRect = container.getBoundingClientRect();

            if (this.isMobile) {
                const y = touch.clientY - containerRect.top;
                const height = containerRect.height;
                const percentage = Math.max(20, Math.min(80, (y / height) * 100));
                
                this.editorHeightPercent = percentage;
                this.editorPane.style.flexGrow = percentage;
                this.editorPane.style.flexShrink = 0;
                this.previewPane.style.flexGrow = 100 - percentage;
                this.previewPane.style.flexShrink = 0;
            }
        });

        document.addEventListener('touchend', () => {
            if (this.isDragging) {
                this.isDragging = false;
                this.resizer.classList.remove('active');
                
                if (this.isMobile) {
                    localStorage.setItem('markdown-editor-mobile-height', this.editorHeightPercent);
                }
            }
        });
    }

    checkMobile() {
        this.isMobile = window.innerWidth <= 768;
        
        if (this.isMobile) {
            this.applyMobileLayout();
        } else {
            this.applyDesktopLayout();
        }
    }

    applyMobileLayout() {
        this.editorPane.style.minWidth = 'auto';
        this.previewPane.style.minWidth = 'auto';

        switch (this.mobileViewMode) {
            case 'editor':
                this.editorPane.style.display = 'flex';
                this.previewPane.style.display = 'none';
                this.resizer.style.display = 'none';
                this.editorPane.style.flexGrow = 1;
                this.editorPane.style.flexShrink = 0;
                break;
            case 'preview':
                this.editorPane.style.display = 'none';
                this.previewPane.style.display = 'flex';
                this.resizer.style.display = 'none';
                this.previewPane.style.flexGrow = 1;
                this.previewPane.style.flexShrink = 0;
                break;
            case 'split':
            default:
                this.editorPane.style.display = 'flex';
                this.previewPane.style.display = 'flex';
                this.resizer.style.display = 'block';
                this.editorPane.style.flexGrow = this.editorHeightPercent;
                this.editorPane.style.flexShrink = 0;
                this.previewPane.style.flexGrow = 100 - this.editorHeightPercent;
                this.previewPane.style.flexShrink = 0;
                break;
        }

        this.updateViewToggleButton();
    }

    applyDesktopLayout() {
        this.editorPane.style.display = 'flex';
        this.previewPane.style.display = 'flex';
        this.resizer.style.display = 'block';

        const savedWidth = localStorage.getItem('markdown-editor-width');
        if (savedWidth) {
            this.editorPane.style.flexGrow = parseFloat(savedWidth);
            this.previewPane.style.flexGrow = 100 - parseFloat(savedWidth);
        } else {
            this.editorPane.style.flexGrow = 50;
            this.previewPane.style.flexGrow = 50;
        }
        this.editorPane.style.flexShrink = 0;
        this.previewPane.style.flexShrink = 0;
        this.editorPane.style.minWidth = '300px';
        this.previewPane.style.minWidth = '300px';
        this.editorPane.style.overflow = 'visible';
        this.previewPane.style.overflow = 'visible';
    }

    updateViewToggleButton() {
        if (!this.viewToggle) return;
        
        switch (this.mobileViewMode) {
            case 'editor':
                this.viewToggle.textContent = '👁️';
                this.viewToggle.title = '切换到预览区';
                break;
            case 'preview':
                this.viewToggle.textContent = '✏️';
                this.viewToggle.title = '切换到编辑区';
                break;
            case 'split':
            default:
                this.viewToggle.textContent = '⬆️⬇️';
                this.viewToggle.title = '切换显示模式 (双栏/仅编辑/仅预览)';
                break;
        }
    }

    toggleMobileView() {
        const modes = ['split', 'editor', 'preview'];
        const currentIndex = modes.indexOf(this.mobileViewMode);
        const nextIndex = (currentIndex + 1) % modes.length;
        this.mobileViewMode = modes[nextIndex];
        
        localStorage.setItem('markdown-editor-mobile-view-mode', this.mobileViewMode);
        
        this.applyMobileLayout();
        
        let message = '';
        switch (this.mobileViewMode) {
            case 'editor':
                message = '已切换到仅编辑模式';
                break;
            case 'preview':
                message = '已切换到仅预览模式';
                break;
            case 'split':
            default:
                message = '已切换到双栏模式';
                break;
        }
        this.showToast(message, 'info');
    }

    showToast(message, type = 'info') {
        this.toast.textContent = message;
        this.toast.className = 'toast';
        this.toast.classList.add(type);
        
        setTimeout(() => {
            this.toast.classList.add('show');
        }, 10);

        setTimeout(() => {
            this.toast.classList.remove('show');
        }, 3000);
    }

    setupEventListeners() {
        this.editor.addEventListener('input', () => {
            this.renderMarkdown();
            this.savePreferences();
        });

        this.editor.addEventListener('paste', (e) => {
            this.handleImagePaste(e);
        });

        this.themeToggle.addEventListener('click', () => {
            this.toggleTheme();
        });

        this.codeThemeSelect.addEventListener('change', (e) => {
            this.changeCodeTheme(e.target.value);
        });

        this.snapshotBtn.addEventListener('click', () => {
            this.showSnapshotModal();
        });

        this.closeModalBtn.addEventListener('click', () => {
            this.hideSnapshotModal();
        });

        this.snapshotModal.addEventListener('click', (e) => {
            if (e.target === this.snapshotModal) {
                this.hideSnapshotModal();
            }
        });

        this.exportHtmlBtn.addEventListener('click', () => {
            this.exportHtml();
        });

        this.exportTextBtn.addEventListener('click', () => {
            this.exportText();
        });

        this.viewToggle.addEventListener('click', () => {
            if (this.isMobile) {
                this.toggleMobileView();
            }
        });

        window.addEventListener('resize', () => {
            this.checkMobile();
        });

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                this.saveSnapshot();
            }

            if (e.key === 'Escape') {
                this.hideSnapshotModal();
            }
        });

        this.setupResizer();
    }
}

const editor = new MarkdownEditor();
