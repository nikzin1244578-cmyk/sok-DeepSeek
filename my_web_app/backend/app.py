from flask import Flask, request, jsonify
from flask_cors import CORS
import json
import requests
from datetime import datetime

app = Flask(__name__)
# Allow all origins for development
CORS(app)

# Configuration
OPENROUTER_API_KEY = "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"
MODEL = "mistralai/devstral-2512:free"

# Store conversation history (in-memory for demo)
conversations = {}

def get_openrouter_response(messages):
    """Get response from OpenRouter API"""
    try:
        print(f"📡 Sending request to OpenRouter with {len(messages)} messages")
        
        # Prepare headers
        headers = {
            "Authorization": f"Bearer {OPENROUTER_API_KEY}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:5000",
            "X-Title": "DeepSpeek AI",
        }
        
        # Prepare data
        data = {
            "model": MODEL,
            "messages": messages,
            "max_tokens": 1000,
            "temperature": 0.7,
        }
        
        print(f"🔗 Request URL: https://openrouter.ai/api/v1/chat/completions")
        print(f"📦 Request data: {json.dumps(data, indent=2)[:200]}...")
        
        response = requests.post(
            url="https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            data=json.dumps(data),
            timeout=30
        )
        
        print(f"✅ Response status: {response.status_code}")
        
        if response.status_code == 200:
            result = response.json()
            print(f"🤖 AI Response received: {result['choices'][0]['message']['content'][:100]}...")
            return result['choices'][0]['message']['content']
        else:
            error_msg = f"Error: {response.status_code} - {response.text}"
            print(f"❌ {error_msg}")
            return error_msg
            
    except requests.exceptions.Timeout:
        return "Error: Request timed out. Please try again."
    except requests.exceptions.ConnectionError:
        return "Error: Connection error. Check your internet connection."
    except Exception as e:
        error_msg = f"API Error: {str(e)}"
        print(f"❌ Exception: {error_msg}")
        return error_msg

@app.route('/api/chat', methods=['POST'])
def chat():
    """Handle chat messages"""
    try:
        data = request.json
        message = data.get('message', '')
        conversation_id = data.get('conversation_id', 'default')
        
        print(f"💬 New message: {message}")
        print(f"📁 Conversation ID: {conversation_id}")
        
        # Initialize conversation if not exists
        if conversation_id not in conversations:
            conversations[conversation_id] = []
            print(f"🆕 Created new conversation: {conversation_id}")
        
        # Add user message to conversation
        conversations[conversation_id].append({
            "role": "user",
            "content": message,
            "timestamp": datetime.now().isoformat()
        })
        
        print(f"📝 Total messages in conversation: {len(conversations[conversation_id])}")
        
        # Get AI response
        ai_response = get_openrouter_response(conversations[conversation_id])
        
        # Add AI response to conversation
        conversations[conversation_id].append({
            "role": "assistant",
            "content": ai_response,
            "timestamp": datetime.now().isoformat()
        })
        
        print(f"✅ Chat completed successfully")
        
        return jsonify({
            "success": True,
            "response": ai_response,
            "conversation_id": conversation_id,
            "timestamp": datetime.now().isoformat()
        })
        
    except Exception as e:
        print(f"❌ Chat endpoint error: {str(e)}")
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

@app.route('/api/conversations', methods=['GET'])
def get_conversations():
    """Get all conversation IDs"""
    print(f"📚 Getting all conversations: {list(conversations.keys())}")
    return jsonify({
        "success": True,
        "conversations": list(conversations.keys())
    })

@app.route('/api/conversation/<conversation_id>', methods=['GET'])
def get_conversation(conversation_id):
    """Get specific conversation"""
    print(f"📖 Getting conversation: {conversation_id}")
    if conversation_id in conversations:
        return jsonify({
            "success": True,
            "conversation_id": conversation_id,
            "messages": conversations[conversation_id]
        })
    return jsonify({
        "success": False,
        "error": "Conversation not found"
    }), 404

@app.route('/api/new', methods=['POST'])
def new_conversation():
    """Create new conversation"""
    conversation_id = f"conv_{int(datetime.now().timestamp())}"
    conversations[conversation_id] = []
    print(f"🆕 Created new conversation: {conversation_id}")
    return jsonify({
        "success": True,
        "conversation_id": conversation_id
    })

@app.route('/api/delete/<conversation_id>', methods=['DELETE'])
def delete_conversation(conversation_id):
    """Delete conversation"""
    print(f"🗑️ Deleting conversation: {conversation_id}")
    if conversation_id in conversations:
        del conversations[conversation_id]
        return jsonify({
            "success": True,
            "message": f"Conversation {conversation_id} deleted"
        })
    return jsonify({
        "success": False,
        "error": "Conversation not found"
    }), 404

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    print("🏥 Health check requested")
    return jsonify({
        "success": True,
        "status": "healthy",
        "service": "DeepSpeek AI",
        "timestamp": datetime.now().isoformat(),
        "conversations_count": len(conversations)
    })

@app.route('/api/test', methods=['GET'])
def test_api():
    """Test OpenRouter API connection"""
    print("🧪 Testing OpenRouter API connection")
    try:
        test_response = get_openrouter_response([
            {"role": "user", "content": "Hello, are you working? Reply with just 'Yes' if you can read this."}
        ])
        return jsonify({
            "success": True,
            "response": test_response,
            "message": "OpenRouter API is working!"
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

@app.route('/')
def home():
    """Root endpoint"""
    return jsonify({
        "success": True,
        "message": "DeepSpeek AI Backend is running!",
        "endpoints": {
            "chat": "POST /api/chat",
            "conversations": "GET /api/conversations",
            "new": "POST /api/new",
            "health": "GET /api/health",
            "test": "GET /api/test"
        }
    })

if __name__ == '__main__':
    print("=" * 50)
    print("🚀 Starting DeepSpeek AI Server...")
    print(f"🔑 API Key: {OPENROUTER_API_KEY[:15]}...")
    print(f"🤖 Default model: {MODEL}")
    print(f"🌐 Server will run on: http://localhost:5000")
    print("=" * 50)
    app.run(debug=True, port=5000, host='0.0.0.0')