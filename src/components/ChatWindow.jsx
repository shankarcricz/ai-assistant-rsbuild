import { useState, useRef, useEffect } from 'react';
import './ChatWindow.css';

const API_BASE = 'http://genai-lb-1254416538.eu-north-1.elb.amazonaws.com';

const ChatWindow = () => {
  const [messages, setMessages] = useState([
    { role: 'bot', text: 'Hello! Ask me anything about your uploaded resume or job description.' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async () => {
    const query = input.trim();
    if (!query || loading) return;

    setMessages(prev => [...prev, { role: 'user', text: query }]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/retrieve?query=${encodeURIComponent(query)}`);
      const data = await res.json();

      // Handle the nested response shape: { status, response: { answer, citations } }
      const responseBody = data.response ?? data;
      const answer = responseBody.answer ?? responseBody ?? 'No response from server.';
      const citations = responseBody.citations ?? [];
      const query_classification = responseBody.query_classification ?? [];

      console.log('API response:', data);

      setMessages(prev => [
        ...prev,
        { role: 'bot', text: answer, citations, query_classification }
      ]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'bot', text: '⚠️ Network error. Is the server running?' }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="chat-window">
      <div className="chat-header">
        <span className="chat-header-icon">💬</span>
        <div>
          <p className="chat-header-title">AI Assistant</p>
          <p className="chat-header-sub">Ask about your documents</p>
        </div>
        <span className="status-dot"></span>
      </div>

      <div className="chat-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`chat-bubble-wrap ${msg.role}`}>
            <div className={`chat-bubble ${msg.role}`}>
              <p className="query-classification"><b>Your Query Type: </b> {msg.query_classification}</p>
              {/* Render answer text, preserving **bold** markdown-style */}
              {msg.text && renderAnswer(msg.text)}

              {/* Render citations if present */}
              {msg.citations && msg.citations.length > 0 && (
                <div className="citations">
                  <p className="citations-title">📎 Sources</p>
                  {msg.citations.map((c, idx) => (
                    <div key={idx} className="citation-item">
                      <span className="citation-source">{c.source_file}</span>
                      <p className="citation-chunk">{c.chunk}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="chat-bubble-wrap bot">
            <div className="chat-bubble bot typing">
              <span></span><span></span><span></span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="chat-input-area">
        <textarea
          className="chat-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type your message… (Enter to send)"
          rows={1}
          disabled={loading}
        />
        <button
          className="chat-send-btn"
          onClick={sendMessage}
          disabled={loading || !input.trim()}
        >
          ➤
        </button>
      </div>
    </div>
  );
};

/**
 * Renders answer text, converting **bold** markers to <strong> elements.
 */
function renderAnswer(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        // Preserve newlines
        return part.split('\n').map((line, j, arr) => (
          <span key={`${i}-${j}`}>
            {line}
            {j < arr.length - 1 && <br />}
          </span>
        ));
      })}
    </span>
  );
}

export default ChatWindow;
