const express = require('express');
const cors = require('cors');
const ytdl = require('@distube/ytdl-core');
const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const execPromise = util.promisify(exec);

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Create temp directory
const tempDir = path.join(__dirname, 'temp');
if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir);
}

// Check if yt-dlp is available
let ytdlpAvailable = false;
try {
    require('child_process').execSync('yt-dlp --version', { stdio: 'ignore' });
    ytdlpAvailable = true;
    console.log('✅ yt-dlp detected - All quality downloads enabled!');
} catch (e) {
    console.log('⚠️  yt-dlp not found - Only basic qualities available');
}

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

            if (ytdlpAvailable) {
                // Use yt-dlp to get format info (more reliable)
                try {
                    const { stdout } = await execPromise(`yt-dlp --no-check-certificate --dump-json "${url}"`);
                    const info = JSON.parse(stdout);
                    
                    // Get unique video formats
                    const formats = info.formats
                        .filter(f => f.vcodec !== 'none' && f.height) // Has video
                        .map(f => ({
                            quality: f.format_note || `${f.height}p`,
                            height: f.height,
                            width: f.width,
                            fps: f.fps || 30,
                            container: f.ext,
                            hasAudio: f.acodec !== 'none',
                            filesize: f.filesize ? `${(f.filesize / 1024 / 1024).toFixed(2)} MB` : 'N/A',
                            format_id: f.format_id,
                            itag: f.format_id  // Use format_id as itag for consistency
                        }));

                    // Sort and remove duplicates
                    formats.sort((a, b) => b.height - a.height);
                    
                    const uniqueFormats = [];
                    const seen = new Set();
                    
                    for (const format of formats) {
                        const key = format.quality;
                        if (!seen.has(key)) {
                            seen.add(key);
                            uniqueFormats.push({
                                ...format,
                                note: '✅ yt-dlp will merge audio automatically'
                            });
                        }
                    }

                    console.log(`✅ Found ${uniqueFormats.length} quality options via yt-dlp`);

                    res.json({
                        success: true,
                        platform: 'YouTube',
                        title: info.title,
                        author: info.uploader || info.channel,
                        duration: info.duration,
                        thumbnail: info.thumbnail,
                        formats: uniqueFormats.slice(0, 10) // Top 10 qualities
                    });
                } catch (error) {
                    console.error('yt-dlp error:', error.message);
                    // Fallback to ytdl-core
                    throw error;
                }
            } else {
                // Fallback to ytdl-core
                const info = await ytdl.getInfo(url);
                
                const formats = info.formats
                    .filter(f => f.hasVideo && f.hasAudio)
                    .map(f => ({
                        quality: f.qualityLabel || f.quality,
                        height: f.height || 0,
                        container: f.container,
                        filesize: f.contentLength ? `${(f.contentLength / 1024 / 1024).toFixed(2)} MB` : 'N/A',
                        itag: f.itag,
                        note: '✅ With audio'
                    }));

                formats.sort((a, b) => b.height - a.height);

                const uniqueFormats = [];
                const seen = new Set();
                
                for (const format of formats) {
                    if (!seen.has(format.quality)) {
                        seen.add(format.quality);
                        uniqueFormats.push(format);
                    }
                }

                console.log(`✅ Found ${uniqueFormats.length} quality options via ytdl-core`);

                res.json({
                    success: true,
                    platform: 'YouTube',
                    title: info.videoDetails.title,
                    author: info.videoDetails.author.name,
                    duration: info.videoDetails.lengthSeconds,
                    thumbnail: info.videoDetails.thumbnails[info.videoDetails.thumbnails.length - 1].url,
                    formats: uniqueFormats
                });
            }
        } else {
            res.status(400).json({ 
                error: 'Twitter/X support requires yt-dlp.',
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
            console.log(`\n📥 Download request`);
            console.log(`🎯 Quality ID received: "${quality}"`);
            console.log(`🎯 Quality ID type: ${typeof quality}`);

            if (ytdlpAvailable) {
                // Use yt-dlp for download (much more reliable!)
                const timestamp = Date.now();
                const outputPath = path.join(tempDir, `video_${timestamp}.mp4`);

                console.log(`📦 Using yt-dlp to download...`);

                // The quality parameter should now be the format_id (like "137" or "248")
                // yt-dlp command with format selection
                let formatSelector;
                if (quality && quality !== 'auto') {
                    // Use the specific format ID + best audio
                    formatSelector = `-f "${quality}+bestaudio/best"`;
                } else {
                    // Default to best quality
                    formatSelector = '-f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best"';
                }
                
                const command = `yt-dlp --no-check-certificate ${formatSelector} --merge-output-format mp4 -o "${outputPath}" "${url}"`;

                console.log(`🔧 Command: ${command}`);

                try {
                    // Execute yt-dlp
                    await execPromise(command);

                    console.log(`✅ Download complete!`);
                    console.log(`📤 Sending to browser...`);

                    // Get the filename from yt-dlp output or use a default
                    const { stdout } = await execPromise(`yt-dlp --no-check-certificate --get-filename -o "%(title)s.%(ext)s" "${url}"`);
                    const filename = stdout.trim().replace(/[^\w\s.-]/gi, '').substring(0, 100);

                    // Set headers
                    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
                    res.setHeader('Content-Type', 'video/mp4');

                    // Stream file to client
                    const fileStream = fs.createReadStream(outputPath);
                    fileStream.pipe(res);

                    // Cleanup after sending
                    fileStream.on('end', () => {
                        setTimeout(() => {
                            if (fs.existsSync(outputPath)) {
                                fs.unlinkSync(outputPath);
                                console.log(`🧹 Temp file cleaned up\n`);
                            }
                        }, 1000);
                    });

                    fileStream.on('error', (err) => {
                        console.error('❌ Stream error:', err.message);
                        if (fs.existsSync(outputPath)) {
                            fs.unlinkSync(outputPath);
                        }
                    });

                } catch (error) {
                    console.error('❌ yt-dlp download error:', error.message);
                    if (fs.existsSync(outputPath)) {
                        fs.unlinkSync(outputPath);
                    }
                    throw error;
                }

            } else {
                // Fallback to ytdl-core (only works for formats with audio)
                console.log(`📦 Using ytdl-core (limited to formats with audio)`);
                
                const info = await ytdl.getInfo(url);
                const title = info.videoDetails.title.replace(/[^\w\s-]/gi, '').substring(0, 50);
                
                const selectedFormat = info.formats.find(f => f.itag == quality);
                
                if (!selectedFormat || !selectedFormat.hasAudio) {
                    return res.status(400).json({ 
                        error: 'This quality requires yt-dlp. Please install yt-dlp or select 360p.'
                    });
                }

                res.setHeader('Content-Disposition', `attachment; filename="${title}.mp4"`);
                res.setHeader('Content-Type', 'video/mp4');

                ytdl(url, { format: selectedFormat })
                    .on('progress', (chunkLength, downloaded, total) => {
                        const percent = ((downloaded / total) * 100).toFixed(1);
                        process.stdout.write(`   Progress: ${percent}%\r`);
                    })
                    .on('end', () => console.log('\n✅ Download complete!\n'))
                    .on('error', (err) => {
                        console.error('\n❌ Error:', err.message);
                        if (!res.headersSent) {
                            res.status(500).json({ error: 'Download failed' });
                        }
                    })
                    .pipe(res);
            }

        } else {
            res.status(400).json({ 
                error: 'Only YouTube is supported currently.'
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
        ytdlpAvailable: ytdlpAvailable,
        capabilities: ytdlpAvailable ? 'All qualities with audio' : 'Limited to 360p/720p'
    });
});

app.listen(PORT, () => {
    console.log(`\n${'='.repeat(70)}`);
    console.log(`🚀 Video Downloader Backend API`);
    console.log(`${'='.repeat(70)}`);
    console.log(`🌐 Running on: http://localhost:${PORT}`);
    console.log(`\n📺 Download Engine:`);
    if (ytdlpAvailable) {
        console.log(`   ✅ yt-dlp - Can download ALL qualities with audio!`);
        console.log(`   ✅ Automatically merges video + audio streams`);
        console.log(`   ✅ 1080p, 1440p, 4K all work perfectly!`);
    } else {
        console.log(`   ⚠️  ytdl-core only - Limited to formats with built-in audio`);
        console.log(`   💡 Install yt-dlp for full quality support`);
    }
    console.log(`${'='.repeat(70)}\n`);
});