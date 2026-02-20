const express = require('express');
const cors = require('cors');
const ytdl = require('@distube/ytdl-core');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Helper function to detect platform
function detectPlatform(url) {
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
        return 'youtube';
    } else if (url.includes('twitter.com') || url.includes('x.com')) {
        return 'twitter';
    }
    return null;
}

// Get video info endpoint
app.post('/api/video-info', async (req, res) => {
    try {
        const { url } = req.body;
        
        if (!url) {
            return res.status(400).json({ error: 'URL is required' });
        }

        const platform = detectPlatform(url);
        
        if (!platform) {
            return res.status(400).json({ error: 'Unsupported platform' });
        }

        if (platform === 'youtube') {
            console.log(`\n📋 Fetching info for: ${url}`);
            const info = await ytdl.getInfo(url);
            
            // Get ALL formats with both video and audio
            let combinedFormats = info.formats
                .filter(f => f.hasVideo && f.hasAudio)
                .map(f => ({
                    quality: f.qualityLabel || f.quality,
                    container: f.container,
                    filesize: f.contentLength ? `${(f.contentLength / 1024 / 1024).toFixed(2)} MB` : 'N/A',
                    itag: f.itag,
                    height: f.height || 0,
                    width: f.width || 0,
                    fps: f.fps || 0
                }));

            console.log(`📊 Found ${combinedFormats.length} formats with audio+video`);

            // Sort by quality (highest first)
            combinedFormats.sort((a, b) => b.height - a.height);

            // Remove duplicates by quality label, keeping the best filesize
            const qualityMap = new Map();
            for (const format of combinedFormats) {
                const key = format.quality;
                if (!qualityMap.has(key)) {
                    qualityMap.set(key, format);
                }
            }
            
            const uniqueFormats = Array.from(qualityMap.values());

            console.log(`✅ Returning ${uniqueFormats.length} unique quality options`);
            uniqueFormats.forEach(f => {
                console.log(`   - ${f.quality} (${f.width}x${f.height}) - ${f.filesize}`);
            });

            res.json({
                success: true,
                platform: 'YouTube',
                title: info.videoDetails.title,
                author: info.videoDetails.author.name,
                duration: info.videoDetails.lengthSeconds,
                thumbnail: info.videoDetails.thumbnails[info.videoDetails.thumbnails.length - 1].url,
                formats: uniqueFormats
            });
        } else {
            res.status(400).json({ 
                error: 'Twitter/X support requires yt-dlp. Currently only YouTube is supported.',
            });
        }

    } catch (error) {
        console.error('❌ Error fetching video info:', error.message);
        res.status(500).json({ 
            error: 'Failed to fetch video information',
            details: error.message 
        });
    }
});

// Download video endpoint
app.post('/api/download', async (req, res) => {
    try {
        const { url, quality } = req.body;
        
        if (!url) {
            return res.status(400).json({ error: 'URL is required' });
        }

        const platform = detectPlatform(url);

        if (platform === 'youtube') {
            const info = await ytdl.getInfo(url);
            const title = info.videoDetails.title.replace(/[^\w\s-]/gi, '').substring(0, 50);
            
            console.log(`\n📥 Download request for: ${title}`);
            console.log(`🎯 Requested quality itag: ${quality}`);

            // Set headers for download
            res.setHeader('Content-Disposition', `attachment; filename="${title}.mp4"`);
            res.setHeader('Content-Type', 'video/mp4');

            // Get formats with both audio and video
            const combinedFormats = info.formats.filter(f => f.hasVideo && f.hasAudio);
            
            let selectedFormat = null;

            if (quality && quality !== 'auto') {
                // User selected a specific quality
                selectedFormat = combinedFormats.find(f => f.itag == quality);
                if (selectedFormat) {
                    console.log(`✅ Found requested format: ${selectedFormat.qualityLabel}`);
                }
            }

            if (!selectedFormat && combinedFormats.length > 0) {
                // Use the best quality format with both audio and video
                selectedFormat = combinedFormats.reduce((best, current) => {
                    const bestHeight = best.height || parseInt(best.qualityLabel) || 0;
                    const currentHeight = current.height || parseInt(current.qualityLabel) || 0;
                    return currentHeight > bestHeight ? current : best;
                }, combinedFormats[0]);
                console.log(`📌 Auto-selected best format: ${selectedFormat.qualityLabel}`);
            }

            if (selectedFormat) {
                console.log(`📺 Quality: ${selectedFormat.qualityLabel || selectedFormat.quality}`);
                console.log(`📐 Resolution: ${selectedFormat.width}x${selectedFormat.height}`);
                console.log(`📦 Container: ${selectedFormat.container}`);
                console.log(`⬇️  Starting download...\n`);

                // Stream directly to the response
                ytdl(url, { format: selectedFormat })
                    .on('progress', (chunkLength, downloaded, total) => {
                        const percent = ((downloaded / total) * 100).toFixed(1);
                        process.stdout.write(`   Progress: ${percent}%\r`);
                    })
                    .on('end', () => {
                        console.log('\n✅ Download complete!\n');
                    })
                    .on('error', (err) => {
                        console.error('\n❌ Download error:', err.message);
                        if (!res.headersSent) {
                            res.status(500).json({ error: 'Download failed', details: err.message });
                        }
                    })
                    .pipe(res);
            } else {
                console.log('⚠️  No suitable format found, trying fallback...');
                
                ytdl(url, { quality: 'highest', filter: 'audioandvideo' })
                    .on('progress', (chunkLength, downloaded, total) => {
                        const percent = ((downloaded / total) * 100).toFixed(1);
                        process.stdout.write(`   Progress: ${percent}%\r`);
                    })
                    .on('end', () => {
                        console.log('\n✅ Download complete!\n');
                    })
                    .on('error', (err) => {
                        console.error('\n❌ Download error:', err.message);
                        if (!res.headersSent) {
                            res.status(500).json({ error: 'Download failed', details: err.message });
                        }
                    })
                    .pipe(res);
            }

        } else {
            res.status(400).json({ 
                error: 'Twitter/X support requires yt-dlp. Currently only YouTube is supported.'
            });
        }

    } catch (error) {
        console.error('❌ Error downloading video:', error.message);
        if (!res.headersSent) {
            res.status(500).json({ 
                error: 'Failed to download video',
                details: error.message 
            });
        }
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        message: 'Video downloader API is running',
        platform: 'YouTube (with quality selection)'
    });
});

app.listen(PORT, () => {
    console.log(`\n${'='.repeat(70)}`);
    console.log(`🚀 Video Downloader Backend API`);
    console.log(`${'='.repeat(70)}`);
    console.log(`🌐 Running on: http://localhost:${PORT}`);
    console.log(`\n📡 Endpoints:`);
    console.log(`   POST /api/video-info  - Get video information with quality options`);
    console.log(`   POST /api/download    - Download video in selected quality`);
    console.log(`   GET  /api/health      - Health check`);
    console.log(`\n📺 Features:`);
    console.log(`   ✅ YouTube downloads with quality selection`);
    console.log(`   ✅ Multiple quality options (360p, 720p, 1080p, etc.)`);
    console.log(`   ✅ Audio included in all downloads`);
    console.log(`   ✅ Real-time download progress`);
    console.log(`${'='.repeat(70)}\n`);
});
