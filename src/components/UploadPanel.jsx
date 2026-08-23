import { useState } from 'react';
import './UploadPanel.css';

const API_BASE = 'http://genai-lb-1254416538.eu-north-1.elb.amazonaws.com';
const LOCAL_API_BASE = 'http://localhost:8000'

const UploadPanel = () => {
  const [fileType, setFileType] = useState('');
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState(null); // null | 'loading' | 'success' | 'error'
  const [message, setMessage] = useState('');

  const handleCheckbox = (type) => {
    setFileType(prev => (prev === type ? '' : type));
  };

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected && selected.type === 'application/pdf') {
      setFile(selected);
      setMessage('');
    } else {
      setFile(null);
      setMessage('Please select a valid PDF file.');
    }
  };

  const handleSubmit = async () => {
    if (!fileType) {
      setMessage('Please select Resume or JD.');
      return;
    }
    if (!file) {
      setMessage('Please upload a PDF file.');
      return;
    }

    const formData = new FormData();
    formData.append('input_pdf', file);
    formData.append('fileType', fileType);

    setStatus('loading');
    setMessage('');

    try {
      const res = await fetch(`${LOCAL_API_BASE}/ingest?fileType=${fileType}`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setStatus('success');
        setMessage(data.message || 'Ingested successfully!');
      } else {
        setStatus('error');
        setMessage('Ingestion failed. Try again.');
      }
    } catch (err) {
      setStatus('error');
      setMessage('Network error. Is the server running?');
    }
  };

  const handleReset = () => {
    setFileType('');
    setFile(null);
    setStatus(null);
    setMessage('');
  };

  return (
    <div className="upload-panel">
      <div className="panel-header">
        <h2 className="panel-title">Upload Document</h2>
        <p className="panel-subtitle">Select document type and upload a PDF to ingest.</p>
      </div>

      {/* Checkboxes */}
      <div className="checkbox-group">
        <label className={`checkbox-card ${fileType === 'resume' ? 'checked' : ''}`}>
          <input
            type="checkbox"
            checked={fileType === 'resume'}
            onChange={() => handleCheckbox('resume')}
          />
          <span className="checkbox-icon">📄</span>
          <span className="checkbox-label">Resume</span>
        </label>
        <label className={`checkbox-card ${fileType === 'jd' ? 'checked' : ''}`}>
          <input
            type="checkbox"
            checked={fileType === 'jd'}
            onChange={() => handleCheckbox('jd')}
          />
          <span className="checkbox-icon">📋</span>
          <span className="checkbox-label">Job Description</span>
        </label>
      </div>

      {/* File Upload */}
      <div className="file-upload-area">
        <label className="file-drop-zone" htmlFor="pdf-upload">
          <span className="upload-icon">☁️</span>
          <span className="upload-text">
            {file ? file.name : 'Click to select a PDF'}
          </span>
          <span className="upload-hint">Only PDF files are accepted</span>
          <input
            id="pdf-upload"
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            hidden
          />
        </label>
      </div>

      {/* Message */}
      {message && (
        <div className={`status-msg ${status === 'success' ? 'msg-success' : status === 'error' ? 'msg-error' : 'msg-warn'}`}>
          {message}
        </div>
      )}

      {/* Actions */}
      <div className="action-row">
        <button className="btn-secondary" onClick={handleReset}>
          Reset
        </button>
        <button
          className="btn-primary"
          onClick={handleSubmit}
          disabled={status === 'loading'}
        >
          {status === 'loading' ? 'Uploading...' : 'Submit'}
        </button>
      </div>

      {status === 'success' && (
        <div className="success-banner">
          ✅ Document ingested successfully!
        </div>
      )}
    </div>
  );
};

export default UploadPanel;
