# Video Downloader - React Application

A modern, professional video downloader built with **React** and **Node.js/Express**. Download YouTube videos in multiple quality options including 1080p!

## ✨ Features

- 🎨 **Modern React UI** - Beautiful, responsive interface
- 📺 **Multiple Quality Options** - 360p, 480p, 720p, 1080p, and more
- 🎵 **Audio Included** - All downloads include audio
- ⚡ **Fast & Efficient** - Direct streaming, no temp files
- 📱 **Responsive Design** - Works on desktop and mobile
- 🎯 **Quality Selection** - Choose exactly which quality you want

## 🚀 Quick Start

### Prerequisites

- **Node.js** (v14 or higher) - [Download](https://nodejs.org/)
- **npm** (comes with Node.js)

### Installation

1. **Extract the `react-video-downloader` folder** to your desired location

2. **Install Backend Dependencies:**
   ```bash
   cd react-video-downloader/backend
   npm install
   ```

3. **Install Frontend Dependencies:**
   ```bash
   cd ../
   npm install
   ```

## 🎮 Running the Application

You need to run **TWO terminals** - one for backend, one for frontend:

### Terminal 1 - Backend (Port 3001)

```bash
cd react-video-downloader/backend
npm start
```

You should see:
```
🚀 Video Downloader Backend API
🌐 Running on: http://localhost:3001
```

### Terminal 2 - Frontend (Port 3000)

```bash
cd react-video-downloader
npm start
```

Your browser will automatically open to `http://localhost:3000`

## 📖 How to Use

1. **Paste a YouTube URL** in the input field
2. **Click "Get Video Info"** to fetch available qualities
3. **Select your desired quality** from the dropdown
4. **Click "Download Video"** to download

The video will be saved to your browser's downloads folder!

## 📁 Project Structure

```
react-video-downloader/
├── backend/
│   ├── server.js          # Express API server
│   ├── package.json       # Backend dependencies
│   └── node_modules/      # (created after npm install)
│
├── src/
│   ├── App.js            # Main React component
│   ├── App.css           # Styling
│   ├── index.js          # React entry point
│   └── index.css         # Global styles
│
├── public/
│   └── index.html        # HTML template
│
├── package.json          # Frontend dependencies
└── README.md            # This file
```

## 🎯 Available Quality Options

The app automatically detects and displays all available quality options for each video:

- **2160p (4K)** - If available
- **1440p (2K)** - If available
- **1080p (Full HD)** - Most common high quality
- **720p (HD)** - Standard HD
- **480p** - Standard definition
- **360p** - Mobile quality

*Note: Available qualities depend on what the video uploader provided.*

## 🔧 Troubleshooting

### Backend won't start
- Make sure port 3001 is not already in use
- Check that you ran `npm install` in the `backend` folder
- Verify Node.js is installed: `node --version`

### Frontend won't start
- Make sure port 3000 is not already in use
- Check that you ran `npm install` in the root folder
- Close and restart the terminal

### "Backend server is not running" error
- Make sure the backend is running on port 3001
- Check Terminal 1 for errors
- Try restarting the backend server

### Downloads don't work
- Check that your browser allows downloads
- Some browsers block automatic downloads - check browser settings
- Try a different video URL

### No quality options showing
- This is likely a YouTube API change
- Check the backend terminal for errors
- Try updating the `@distube/ytdl-core` package:
  ```bash
  cd backend
  npm update @distube/ytdl-core
  ```

## 🛠️ Development

### Running in Development Mode

**Backend with auto-reload:**
```bash
cd backend
npm run dev  # Uses nodemon
```

**Frontend with hot-reload:**
```bash
npm start    # Already includes hot reload
```

### Building for Production

```bash
npm run build
```

This creates an optimized production build in the `build/` folder.

## ⚠️ Legal Notice

**Important:** This tool is for educational purposes only.

- Only download content you have rights to
- Respect copyright laws
- Review platform Terms of Service:
  - [YouTube Terms](https://www.youtube.com/t/terms)
  - [Twitter/X Terms](https://twitter.com/tos)

## 🎨 Tech Stack

### Frontend
- React 18
- Axios for API calls
- Modern CSS with animations

### Backend
- Express.js
- @distube/ytdl-core for YouTube downloads
- CORS enabled

## 📝 Scripts

**Frontend:**
- `npm start` - Start development server
- `npm run build` - Build for production
- `npm test` - Run tests

**Backend:**
- `npm start` - Start server
- `npm run dev` - Start with nodemon (auto-reload)

## 🚧 Future Enhancements

- [ ] Add Twitter/X support (requires yt-dlp)
- [ ] Download queue/history
- [ ] Playlist support
- [ ] Audio-only downloads
- [ ] Format conversion
- [ ] Download progress bar in UI

## 📄 License

ISC License - Free to use and modify

---

**Need help?** Check the troubleshooting section or open an issue!

Made with ❤️ using React
