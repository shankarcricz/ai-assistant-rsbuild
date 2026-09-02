import { useState, useRef, useEffect } from 'react';
import './ChatWindow.css';

const LOCAL_API_BASE = 'http://localhost:8000';

const ChatWindow = () => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState([]); // { query, citations, answer, error }
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, loading]);

  async function askQuestion(query) {
    setLoading(true);
    // Add the new turn immediately so the question shows right away
    setTurns((prev) => [...prev, { query, citations: [], answer: '', error: null }]);

    const updateLastTurn = (patch) => {
      setTurns((prev) => {
        const next = [...prev];
        next[next.length - 1] = { ...next[next.length - 1], ...patch };
        return next;
      });
    };

    try {
      const res = await fetch(`${LOCAL_API_BASE}/retrieve?query=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let boundary;
        while ((boundary = buffer.indexOf('\n\n')) !== -1) {
          const rawEvent = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);

          if (rawEvent.startsWith('data: ')) {
            const payload = JSON.parse(rawEvent.slice(6));

            if (payload.type === 'citations') {
              updateLastTurn({ citations: payload.results });
            } else if (payload.type === 'answer') {
              updateLastTurn({ answer: payload.results.answer });
              setLoading(false);
            } else if (payload.type === 'no_context') {
              updateLastTurn({ answer: payload.results })
              setLoading(false)
            }
          }
        }
      }
    } catch (err) {
      updateLastTurn({ error: 'Something went wrong fetching your answer. Please try again.' });
      setLoading(false);
    }
  }

  const sendMessage = () => {
    const query = input.trim();
    if (!query || loading) return;
    setInput('');
    askQuestion(query);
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
        {turns.length === 0 && (
          <div className="chat-bubble-wrap bot">
            <div className="chat-bubble bot">
              Hello! Ask me anything about your uploaded resume or job description.
            </div>
          </div>
        )}

        {turns.map((turn, i) => (
          <div key={i} className="chat-turn">
            <div className="chat-bubble-wrap user">
              <div className="chat-bubble user">{turn.query}</div>
            </div>

            {turn.citations.length > 0 && (
              <div className="citations-wrap">
                <p className="citations-title">Retrieved Documents</p>
                {turn.citations.map((citation) => (
                  <div key={citation.id} className="citation-item">
                    <span className="citation-source">{citation?.metadata?.source_file}</span>
                    <p className="citation-chunk">{citation?.document}</p>
                  </div>
                ))}
              </div>
            )}
            {
              turn.webSearch && (
                <div className="citations-wrap">
                  <p className="citations-title">Web Search</p>
                  <p className="citation-chunk">{turn.results}</p>
                </div>
              )
            }

            {turn.answer && (
              <div className="answer">
                <p className="answer-text">{renderAnswer(turn.answer)}</p>
              </div>
            )}

            {turn.error && (
              <div className="chat-bubble-wrap bot">
                <div className="chat-bubble bot error">{turn.error}</div>
              </div>
            )}

            {loading && i === turns.length - 1 && !turn.answer && !turn.error && (
              <div className="chat-bubble-wrap bot">
                <div className="chat-bubble bot typing">
                  <span></span><span></span><span></span>
                </div>
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="chat-input-area">
        <textarea
          className="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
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

function renderAnswer(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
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