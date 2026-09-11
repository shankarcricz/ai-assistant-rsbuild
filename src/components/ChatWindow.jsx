import { useState, useRef, useEffect } from 'react';
import './ChatWindow.css';

const LOCAL_API_BASE = 'http://localhost:8000';
const API_BASE = 'http://genai-lb-1254416538.eu-north-1.elb.amazonaws.com';


const ChatWindow = () => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [approvalRequest, setApprovalRequest] = useState(null);
  const [turns, setTurns] = useState([]); // { query, citations, answer, error }
  const bottomRef = useRef(null);


  const format = (input) => {
    return typeof input==='object' ?  `Node ${input.node_name} is running...`: input?.results

  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, loading]);

  const updateLastTurn = (patch) => {
    setTurns((prev) => {
      const next = [...prev];
      next[next.length - 1] = { ...next[next.length - 1], ...patch };
      return next;
    });
  };

  async function askQuestion(query) {
    setLoading(true);
    // Add the new turn immediately so the question shows right away
    setTurns((prev) => [...prev, { query, citations: [], answer: '', error: null }]);

    try {
      const res = await fetch(`${API_BASE}/retrieve?query=${encodeURIComponent(query)}`);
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
            } else if (payload.type === 'approval_required') {
              setApprovalRequest({
                threadId: payload.thread_id,
                question: payload.results?.question || 'Would you like me to search the web for this?',
              });
            } else if (payload.type === 'answer') {
              updateLastTurn({ answer: payload.results.answer });
              setLoading(false);
            } else if (payload.type === 'no_context') {
              updateLastTurn({ answer: payload.results })
              setLoading(false)
            } else if (payload.type === 'webSearch'){
              updateLastTurn({webSearch: payload.results})
            }
          }
        }
      }
    } catch (err) {
      updateLastTurn({ error: 'Something went wrong fetching your answer. Please try again.' });
      setLoading(false);
    }
  }

  const [loadingApproved, setLoadingApproved] = useState(false)

  async function respondToApproval(approved) {
    if (!approvalRequest) return;
    setLoadingApproved(true)
    try {
      const res = await fetch(`${LOCAL_API_BASE}/retrieve/approval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thread_id: approvalRequest.threadId,
          approved,
        }),
      });

      if (!res.ok) throw new Error(`Approval request failed: ${res.status}`);

      const payload = await res.json();
      if (payload.type === 'answer') {
        updateLastTurn({
          answer: payload.results?.answer || '',
          citations: payload.results?.citations || [],
        });
      }
      setApprovalRequest(null);
      setLoading(false);
    } catch (err) {
      updateLastTurn({ error: 'Something went wrong processing your web search choice. Please try again.' });
      setApprovalRequest(null);
      setLoading(false);
    } finally {
      setApprovalRequest(null)
      setLoadingApproved(false)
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

            {(turn.citations.length > 0 || turn.webSearch || turn.answer) && (
              <div className="assistant-response">
                {turn.citations.length > 0 && (
                  <div className="citations-wrap">
                    <p className="citations-title">Sources from your files</p>
                    {turn.citations.map((citation) => (
                      <div key={citation.id} className="citation-item">
                        <span className="citation-source">{citation?.metadata?.source_file}</span>
                        <p className="citation-chunk">{citation?.document}</p>
                      </div>
                    ))}
                  </div>
                )}
                {turn.webSearch && (
                  <div className="web-search">
                    <p className="citations-title">Web search</p>
                    <p className="web-search-chunk">{format(turn.webSearch)}</p>
                  </div>
                )}

                {turn.answer && (
                  <div className="answer">
                    <p className="citations-title">Answer</p>
                    <p className="answer-text">{renderAnswer(turn.answer)}</p>
                  </div>
                )}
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

      {approvalRequest && (
        <div className="approval-backdrop" role="presentation">
          <div
            className="approval-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="approval-title"
          >
            <div className="approval-icon" aria-hidden="true">⌕</div>
            <p className="approval-eyebrow">Web search</p>
            <h2 id="approval-title">Search the web for this?</h2>
            <p className="approval-question">{approvalRequest.question}</p>
            <div className="approval-actions">
              <button
                className="approval-btn approval-btn-secondary"
                onClick={() => respondToApproval(false)}
                type="button"
                disabled={loadingApproved}
              >
                No, stay here
              </button>
              <button
                className="approval-btn approval-btn-primary"
                onClick={() => respondToApproval(true)}
                type="button"
                disabled={loadingApproved}
              >
                `${loadingApproved} ? Processing : Yes, search the web`
              </button>
            </div>
          </div>
        </div>
      )}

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