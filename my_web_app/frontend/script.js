// Configuration
const DEFAULT_API_URL = 'http://localhost:5000';
let API_BASE_URL = localStorage.getItem('api_url') || DEFAULT_API_URL;
let currentConversationId = localStorage.getItem('current_conversation') || 'default';
let isGenerating = false;
let abortController = null;

// DOM Elements
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const messagesContainer = document.getElementById('messagesContainer');
const newChatBtn = document.getElementById('newChatBtn');
const clearChatBtn = document.getElementById('clearChatBtn');
const conversationList = document.getElementById('conversationList');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const testBtn = document.getElementById('testBtn');
const connectionStatus = document.getElementById('connectionStatus');
const onlineStatus = document.getElementById('onlineStatus');
const modelBadge = document.getElementById('modelBadge');
const regenerateBtn = document.getElementById('regenerateBtn');
const stopBtn = document.getElementById('stopBtn');
const exportBtn = document.getElementById('exportBtn');
const serverUrlInput = document.getElementById('serverUrl');
const modelSelect = document.getElementById('modelSelect');
const temperatureSlider = document.getElementById('temperatureSlider');
const temperatureValue = document.getElementById('temperatureValue');
const tokensSlider = document.getElementById('tokensSlider');
const tokensValue = document.getElementById('tokensValue');

// Auto-resize textarea
function autoResize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
}

// Show notification
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(n => n.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'error' ? 'exclamation-circle' : type === 'warning' ? 'exclamation-triangle' : 'check-circle'}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideInRight 0.3s ease reverse';
            setTimeout(() => notification.remove(), 300);
        }
    }, 3000);
}

// Update connection status
function updateConnectionStatus(status, message) {
    connectionStatus.className = `connection-status ${status}`;
    connectionStatus.querySelector('span').textContent = message;
    connectionStatus.classList.remove('hidden');
    
    if (status === 'connected') {
        onlineStatus.className = 'online-status connected';
        onlineStatus.innerHTML = '<i class="fas fa-circle"></i> Online';
        setTimeout(() => connectionStatus.classList.add('hidden'), 2000);
    } else if (status === 'error') {
        onlineStatus.className = 'online-status disconnected';
        onlineStatus.innerHTML = '<i class="fas fa-circle"></i> Offline';
    }
}

// Check backend connectivity
async function checkBackendConnection() {
    try {
        updateConnectionStatus('', 'Connecting to server...');
        
        const response = await fetch(`${API_BASE_URL}/api/health`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });
        
        if (response.ok) {
            const data = await response.json();
            updateConnectionStatus('success', 'Connected to DeepSpeek AI server');
            console.log('✅ Backend connected:', data);
            return true;
        } else {
            updateConnectionStatus('error', 'Server error - check backend');
            console.error('❌ Backend error:', response.status);
            return false;
        }
    } catch (error) {
        updateConnectionStatus('error', 'Cannot connect to server');
        console.error('❌ Connection failed:', error);
        return false;
    }
}

// Test API connection
async function testAPIConnection() {
    try {
        updateConnectionStatus('', 'Testing API connection...');
        
        const response = await fetch(`${API_BASE_URL}/api/test`);
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                updateConnectionStatus('success', 'API is working!');
                showNotification('API connection successful!', 'success');
                console.log('✅ API test successful:', data);
            } else {
                updateConnectionStatus('error', 'API test failed');
                showNotification(`API test failed: ${data.error}`, 'error');
            }
        } else {
            updateConnectionStatus('error', 'API test failed');
            showNotification(`API test failed with status ${response.status}`, 'error');
        }
    } catch (error) {
        updateConnectionStatus('error', 'API test error');
        showNotification(`API test error: ${error.message}`, 'error');
        console.error('❌ API test failed:', error);
    }
}

// Create message element
function createMessageElement(content, isUser = false) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isUser ? 'user' : 'ai'}`;
    
    const messageContent = document.createElement('div');
    messageContent.className = 'message-content';
    
    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'avatar-container';
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = isUser ? 'U' : 'AI';
    
    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.innerHTML = formatMessage(content);
    
    avatarDiv.appendChild(avatar);
    messageContent.appendChild(avatarDiv);
    messageContent.appendChild(textDiv);
    messageDiv.appendChild(messageContent);
    
    // Highlight code blocks
    setTimeout(() => {
        textDiv.querySelectorAll('pre code').forEach((block) => {
            hljs.highlightElement(block);
        });
    }, 0);
    
    return messageDiv;
}

// Format message with markdown-like syntax
function formatMessage(text) {
    if (!text) return '';
    
    // Convert URLs to links
    text = text.replace(
        /(https?:\/\/[^\s]+)/g,
        '<a href="$1" target="_blank" class="message-link">$1</a>'
    );
    
    // Convert code blocks with language
    text = text.replace(/```(\w+)?\n([\s\S]*?)```/g, 
        (match, lang, code) => {
            const language = lang || 'text';
            return `<pre><code class="language-${language}">${code.trim()}</code></pre>`;
        }
    );
    
    // Convert inline code
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
    
    // Convert bold text
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Convert italic text
    text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Convert line breaks to paragraphs
    const lines = text.split('\n');
    if (lines.length > 1) {
        text = lines.map(line => {
            if (line.trim()) {
                return `<p>${line}</p>`;
            }
            return '';
        }).join('');
    }
    
    return text;
}

// Show typing indicator
function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message ai';
    typingDiv.id = 'typingIndicator';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'avatar-container';
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = 'AI';
    
    const typing = document.createElement('div');
    typing.className = 'typing-indicator';
    typing.innerHTML = '<span></span><span></span><span></span>';
    
    avatarDiv.appendChild(avatar);
    contentDiv.appendChild(avatarDiv);
    contentDiv.appendChild(typing);
    typingDiv.appendChild(contentDiv);
    messagesContainer.appendChild(typingDiv);
    
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Hide typing indicator
function hideTypingIndicator() {
    const typingIndicator = document.getElementById('typingIndicator');
    if (typingIndicator) {
        typingIndicator.remove();
    }
}

// Send message to API
async function sendMessage(message) {
    if (isGenerating || !message.trim()) return;
    
    isGenerating = true;
    sendBtn.disabled = true;
    stopBtn.disabled = false;
    
    // Create new AbortController for this request
    abortController = new AbortController();
    
    // Add user message to UI
    const userMessage = createMessageElement(message, true);
    messagesContainer.appendChild(userMessage);
    
    // Clear input
    messageInput.value = '';
    messageInput.style.height = 'auto';
    
    // Show typing indicator
    showTypingIndicator();
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: message,
                conversation_id: currentConversationId
            }),
            signal: abortController.signal
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        // Remove typing indicator
        hideTypingIndicator();
        
        if (data.success) {
            // Add AI response to UI
            const aiMessage = createMessageElement(data.response, false);
            messagesContainer.appendChild(aiMessage);
        } else {
            // Show error message
            const errorMessage = createMessageElement(
                `Error: ${data.error || 'Unknown error occurred'}`,
                false
            );
            messagesContainer.appendChild(errorMessage);
        }
        
        // Scroll to bottom
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        
        // Update conversation list
        updateConversationList();
        
    } catch (error) {
        // Check if request was aborted
        if (error.name === 'AbortError') {
            hideTypingIndicator();
            const stopMessage = createMessageElement('Request stopped by user.', false);
            messagesContainer.appendChild(stopMessage);
        } else {
            console.error('Error:', error);
            hideTypingIndicator();
            
            // Show error message
            let errorMsg = `Sorry, I encountered an error: ${error.message}`;
            
            if (error.message.includes('Failed to fetch')) {
                errorMsg = 'Cannot connect to server. Please check if backend is running and URL is correct.';
            } else if (error.message.includes('NetworkError')) {
                errorMsg = 'Network error. Please check your internet connection.';
            }
            
            const errorMessage = createMessageElement(errorMsg, false);
            messagesContainer.appendChild(errorMessage);
        }
    } finally {
        isGenerating = false;
        sendBtn.disabled = false;
        stopBtn.disabled = true;
        abortController = null;
        messageInput.focus();
    }
}

// Stop generating
function stopGenerating() {
    if (abortController && isGenerating) {
        abortController.abort();
        stopBtn.disabled = true;
    }
}

// Load conversation
async function loadConversation(conversationId) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/conversation/${conversationId}`);
        
        if (response.ok) {
            const data = await response.json();
            
            if (data.success) {
                currentConversationId = conversationId;
                localStorage.setItem('current_conversation', conversationId);
                
                // Clear messages container
                messagesContainer.innerHTML = '';
                
                // Add welcome screen if no messages
                if (data.messages.length === 0) {
                    showWelcomeScreen();
                } else {
                    // Display messages
                    data.messages.forEach(msg => {
                        const messageElement = createMessageElement(msg.content, msg.role === 'user');
                        messagesContainer.appendChild(messageElement);
                    });
                }
                
                // Update active conversation in sidebar
                document.querySelectorAll('.conversation-item').forEach(item => {
                    item.classList.remove('active');
                    if (item.getAttribute('data-id') === conversationId) {
                        item.classList.add('active');
                    }
                });
                
                // Scroll to bottom
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
        } else {
            // If conversation not found, show welcome screen
            if (conversationId !== 'default') {
                showWelcomeScreen();
            }
        }
    } catch (error) {
        console.error('Error loading conversation:', error);
        showWelcomeScreen();
    }
}

// Show welcome screen
function showWelcomeScreen() {
    messagesContainer.innerHTML = `
        <div class="welcome-screen">
            <div class="welcome-icon">
                <i class="fas fa-robot"></i>
            </div>
            <h2>How can I help you today?</h2>
            <div class="suggestions">
                <button class="suggestion-btn" data-prompt="Explain quantum computing in simple terms">
                    <i class="fas fa-microchip"></i> Explain quantum computing
                </button>
                <button class="suggestion-btn" data-prompt="Write a Python function to calculate factorial">
                    <i class="fas fa-code"></i> Write Python code
                </button>
                <button class="suggestion-btn" data-prompt="How to improve my productivity?">
                    <i class="fas fa-chart-line"></i> Productivity tips
                </button>
                <button class="suggestion-btn" data-prompt="Tell me a joke about programming">
                    <i class="fas fa-laugh"></i> Tell me a joke
                </button>
            </div>
        </div>
    `;
    
    // Reattach event listeners to suggestion buttons
    document.querySelectorAll('.suggestion-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const prompt = btn.getAttribute('data-prompt');
            sendMessage(prompt);
        });
    });
}

// Update conversation list
async function updateConversationList() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/conversations`);
        
        if (response.ok) {
            const data = await response.json();
            
            if (data.success) {
                conversationList.innerHTML = '';
                
                // Add default conversation if no conversations exist
                if (data.conversations.length === 0) {
                    data.conversations.push('default');
                    if (!conversations['default']) {
                        conversations['default'] = [];
                    }
                }
                
                data.conversations.forEach(convId => {
                    const convItem = document.createElement('div');
                    convItem.className = `conversation-item ${convId === currentConversationId ? 'active' : ''}`;
                    convItem.setAttribute('data-id', convId);
                    
                    // Create display name
                    let displayName = convId;
                    if (convId === 'default') {
                        displayName = 'Welcome Chat';
                    } else if (convId.startsWith('conv_')) {
                        const timestamp = parseInt(convId.split('_')[1]);
                        const date = new Date(timestamp * 1000);
                        displayName = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                    }
                    
                    convItem.innerHTML = `
                        <i class="fas fa-message"></i>
                        <span>${displayName}</span>
                    `;
                    
                    convItem.addEventListener('click', () => {
                        loadConversation(convId);
                    });
                    
                    conversationList.appendChild(convItem);
                });
            }
        }
    } catch (error) {
        console.error('Error updating conversation list:', error);
    }
}

// Create new conversation
async function createNewConversation() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/new`, {
            method: 'POST'
        });
        
        if (response.ok) {
            const data = await response.json();
            
            if (data.success) {
                currentConversationId = data.conversation_id;
                localStorage.setItem('current_conversation', currentConversationId);
                
                // Clear messages and show welcome screen
                showWelcomeScreen();
                
                // Update conversation list
                updateConversationList();
                
                showNotification('New conversation created!', 'success');
            }
        }
    } catch (error) {
        console.error('Error creating new conversation:', error);
        showNotification('Failed to create new conversation', 'error');
    }
}

// Clear current conversation
async function clearConversation() {
    if (confirm('Are you sure you want to clear this conversation?')) {
        try {
            const response = await fetch(`${API_BASE_URL}/api/delete/${currentConversationId}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    createNewConversation();
                    showNotification('Conversation cleared!', 'success');
                }
            }
        } catch (error) {
            console.error('Error clearing conversation:', error);
            showNotification('Failed to clear conversation', 'error');
        }
    }
}

// Export chat
function exportChat() {
    const messages = document.querySelectorAll('.message-text');
    if (messages.length === 0) {
        showNotification('No messages to export', 'warning');
        return;
    }
    
    let exportText = `DeepSpeek AI Conversation Export\n`;
    exportText += `Date: ${new Date().toLocaleString()}\n`;
    exportText += `Conversation ID: ${currentConversationId}\n`;
    exportText += `========================================\n\n`;
    
    messages.forEach((msg, index) => {
        const isUser = msg.closest('.message').classList.contains('user');
        const role = isUser ? 'USER' : 'ASSISTANT';
        exportText += `${role}:\n${msg.textContent}\n\n`;
    });
    
    const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deepspeek_chat_${currentConversationId}_${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showNotification('Chat exported successfully!', 'success');
}

// Load settings
function loadSettings() {
    // Load server URL
    serverUrlInput.value = API_BASE_URL;
    
    // Load model selection
    const savedModel = localStorage.getItem('ai_model') || 'mistralai/devstral-2512:free';
    modelSelect.value = savedModel;
    modelBadge.textContent = getModelDisplayName(savedModel);
    
    // Load temperature
    const savedTemp = localStorage.getItem('ai_temperature') || 0.7;
    temperatureSlider.value = savedTemp;
    temperatureValue.textContent = savedTemp;
    
    // Load tokens
    const savedTokens = localStorage.getItem('ai_max_tokens') || 1000;
    tokensSlider.value = savedTokens;
    tokensValue.textContent = savedTokens;
}

// Save settings
function saveSettings() {
    // Save server URL
    API_BASE_URL = serverUrlInput.value.trim() || DEFAULT_API_URL;
    localStorage.setItem('api_url', API_BASE_URL);
    
    // Save model
    localStorage.setItem('ai_model', modelSelect.value);
    modelBadge.textContent = getModelDisplayName(modelSelect.value);
    
    // Save temperature
    localStorage.setItem('ai_temperature', temperatureSlider.value);
    
    // Save tokens
    localStorage.setItem('ai_max_tokens', tokensSlider.value);
    
    // Close modal
    settingsModal.classList.remove('active');
    
    // Test new connection
    checkBackendConnection();
    
    showNotification('Settings saved successfully!', 'success');
}

// Get model display name
function getModelDisplayName(modelId) {
    const modelNames = {
        'mistralai/devstral-2512:free': 'Mistral DevStral',
        'google/gemini-pro:free': 'Gemini Pro',
        'openai/gpt-3.5-turbo': 'GPT-3.5 Turbo',
        'anthropic/claude-2': 'Claude 2'
    };
    return modelNames[modelId] || modelId;
}

// Initialize application
async function initializeApp() {
    console.log('🚀 Initializing DeepSpeek AI...');

    // Force API URL to localhost:5000
    API_BASE_URL = DEFAULT_API_URL;
    localStorage.setItem('api_url', API_BASE_URL);
    console.log('🌐 API_BASE_URL set to:', API_BASE_URL);

    // Load settings
    loadSettings();

    // Check backend connection
    await checkBackendConnection();

    // Load initial data
    await updateConversationList();

    // Load current conversation
    await loadConversation(currentConversationId);

    // Set focus to input
    messageInput.focus();

    console.log('✅ Initialization complete');
}


// Event Listeners

// Send message on button click
sendBtn.addEventListener('click', () => {
    const message = messageInput.value.trim();
    if (message) {
        sendMessage(message);
    }
});

// Send message on Enter (without Shift)
messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const message = messageInput.value.trim();
        if (message) {
            sendMessage(message);
        }
    }
});

// New chat
newChatBtn.addEventListener('click', createNewConversation);

// Clear chat
clearChatBtn.addEventListener('click', clearConversation);

// Export chat
exportBtn.addEventListener('click', exportChat);

// Test connection
testBtn.addEventListener('click', testAPIConnection);

// Stop generation
stopBtn.addEventListener('click', stopGenerating);

// Regenerate (for future implementation)
regenerateBtn.addEventListener('click', () => {
    showNotification('Regenerate feature coming soon!', 'info');
});

// Settings modal
settingsBtn.addEventListener('click', () => {
    settingsModal.classList.add('active');
});

// Close modal
document.querySelector('.close-modal').addEventListener('click', () => {
    settingsModal.classList.remove('active');
});

// Close modal on outside click
settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
        settingsModal.classList.remove('active');
    }
});

// Save settings
document.getElementById('saveSettings').addEventListener('click', saveSettings);

// Reset settings
document.getElementById('resetSettings').addEventListener('click', () => {
    serverUrlInput.value = DEFAULT_API_URL;
    modelSelect.value = 'mistralai/devstral-2512:free';
    temperatureSlider.value = 0.7;
    tokensSlider.value = 1000;
    temperatureValue.textContent = '0.7';
    tokensValue.textContent = '1000';
});

// Update slider values in real-time
temperatureSlider.addEventListener('input', () => {
    temperatureValue.textContent = temperatureSlider.value;
});

tokensSlider.addEventListener('input', () => {
    tokensValue.textContent = tokensSlider.value;
});

// Sidebar toggle for mobile
document.getElementById('sidebarToggle').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.toggle('active');
});

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', initializeApp);

// Global function for auto-resize (needed for inline handler)
window.autoResize = autoResize;