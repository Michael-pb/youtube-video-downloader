import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [videoInfo, setVideoInfo] = useState(null);
  const [selectedQuality, setSelectedQuality] = useState('');
  const [message, setMessage] = useState({ text: '', type: '' });
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const API_URL = 'http://localhost:3001/api';

  useEffect(() => {
    // Check if backend is running
    axios.get(`${API_URL}/health`)
      .catch(() => {
        setMessage({
          text: '⚠️ Backend server is not running. Please start it on port 3001.',
          type: 'error'
        });
      });
  }, []);

  const handleFetchInfo = async () => {
    if (!url.trim()) {
      setMessage({ text: 'Please enter a video URL', type: 'error' });
      return;
    }

    setLoading(true);
    setVideoInfo(null);
    setMessage({ text: '', type: '' });

    try {
      const response = await axios.post(`${API_URL}/video-info`, { url });
      setVideoInfo(response.data);
      
      // Auto-select the first (highest) quality
      if (response.data.formats && response.data.formats.length > 0) {
        setSelectedQuality(response.data.formats[0].itag);
      }
      
      setMessage({ text: '', type: '' });
    } catch (error) {
      setMessage({
        text: error.response?.data?.error || 'Failed to fetch video info',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!videoInfo) return;

    setDownloading(true);
    setDownloadProgress(0);
    setMessage({ text: '📥 Starting download...', type: 'info' });

    try {
      const response = await axios.post(
        `${API_URL}/download`,
        { url, quality: selectedQuality },
        { 
          responseType: 'blob',
          onDownloadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              setDownloadProgress(percentCompleted);
              setMessage({ 
                text: `⬇️ Downloading... ${percentCompleted}%`, 
                type: 'info' 
              });
            } else {
              // If total is unknown, show indeterminate progress
              setMessage({ 
                text: `⬇️ Downloading... ${(progressEvent.loaded / 1024 / 1024).toFixed(2)} MB`, 
                type: 'info' 
              });
            }
          }
        }
      );

      // Create download link
      const downloadUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `${videoInfo.title}.mp4`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      setDownloadProgress(100);
      setMessage({ text: '✅ Download complete! Check your Downloads folder.', type: 'success' });
    } catch (error) {
      setDownloadProgress(0);
      setMessage({
        text: error.response?.data?.error || 'Download failed. Check the backend terminal for details.',
        type: 'error'
      });
    } finally {
      setDownloading(false);
      // Reset progress after a delay
      setTimeout(() => setDownloadProgress(0), 3000);
    }
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="App">
      <div className="container">
        <h1>🎥 Video Downloader</h1>
        <p className="subtitle">Download videos from YouTube</p>

        <div className="platforms">
          <span className="badge">YouTube</span>
          <span className="badge disabled">X (Twitter) - Coming Soon</span>
        </div>

        <div className="input-group">
          <label htmlFor="url">Video URL</label>
          <input
            type="text"
            id="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleFetchInfo()}
            placeholder="Paste YouTube URL here..."
            disabled={loading}
          />
        </div>

        <button
          className="btn btn-primary"
          onClick={handleFetchInfo}
          disabled={loading || !url.trim()}
        >
          {loading ? (
            <>
              <span className="loader"></span>
              Fetching info...
            </>
          ) : (
            'Get Video Info'
          )}
        </button>

        {message.text && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        {videoInfo && (
          <div className="video-info">
            <h3 className="video-title">{videoInfo.title}</h3>
            
            {videoInfo.thumbnail && (
              <img
                src={videoInfo.thumbnail}
                alt="Video thumbnail"
                className="thumbnail"
              />
            )}

            <div className="meta-info">
              {videoInfo.author && (
                <p><strong>Channel:</strong> {videoInfo.author}</p>
              )}
              {videoInfo.duration && (
                <p><strong>Duration:</strong> {formatDuration(videoInfo.duration)}</p>
              )}
            </div>

            {videoInfo.formats && videoInfo.formats.length > 0 && (
              <div className="quality-selector">
                <label htmlFor="quality">Select Quality:</label>
                <select
                  id="quality"
                  value={selectedQuality}
                  onChange={(e) => setSelectedQuality(e.target.value)}
                >
                  {videoInfo.formats.map((format) => (
                    <option key={format.itag} value={format.itag}>
                      {format.quality} ({format.container}) - {format.filesize}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {downloadProgress > 0 && (
              <div className="progress-container">
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${downloadProgress}%` }}
                  >
                    <span className="progress-text">{downloadProgress}%</span>
                  </div>
                </div>
              </div>
            )}

            <button
              className="btn btn-download"
              onClick={handleDownload}
              disabled={downloading}
            >
              {downloading ? (
                <>
                  <span className="loader"></span>
                  Downloading...
                </>
              ) : (
                '⬇️ Download Video'
              )}
            </button>
          </div>
        )}

        <div className="footer-note">
          <strong>⚠️ Important:</strong> Always respect copyright and platform terms of service.
        </div>
      </div>
    </div>
  );
}

export default App;