const express = require('express');
const ytdl = require('ytdl-core');
const router = express.Router();

// Get video information
router.post('/video-info', async (req, res, next) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ error: 'Invalid YouTube URL' });
    }

    const info = await ytdl.getInfo(url);
    const videoDetails = info.videoDetails;
    const formats = info.formats;

    // Get available video qualities
    const videoFormats = formats
      .filter(format => format.hasVideo && format.hasAudio)
      .map(format => ({
        quality: format.qualityLabel,
        container: format.container,
        size: format.contentLength
      }))
      .filter((format, index, self) => 
        index === self.findIndex(f => f.quality === format.quality)
      );

    // Get audio formats
    const audioFormats = formats
      .filter(format => format.hasAudio && !format.hasVideo)
      .map(format => ({
        quality: format.audioBitrate + 'kbps',
        container: format.container,
        size: format.contentLength
      }));

    res.json({
      success: true,
      data: {
        title: videoDetails.title,
        thumbnail: videoDetails.thumbnails[videoDetails.thumbnails.length - 1].url,
        duration: formatDuration(videoDetails.lengthSeconds),
        author: videoDetails.author.name,
        views: formatViews(videoDetails.viewCount),
        videoId: videoDetails.videoId,
        formats: {
          video: videoFormats,
          audio: audioFormats
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// Download video/audio
router.post('/download', async (req, res, next) => {
  try {
    const { url, type, quality } = req.body;

    if (!url || !type) {
      return res.status(400).json({ error: 'URL and type are required' });
    }

    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ error: 'Invalid YouTube URL' });
    }

    const info = await ytdl.getInfo(url);
    const title = info.videoDetails.title.replace(/[^\w\s]/gi, ''); // Clean filename

    let stream;
    let filename;
    let contentType;

    if (type === 'audio') {
      stream = ytdl(url, {
        filter: 'audioonly',
        quality: 'highestaudio'
      });
      filename = `${title}_audio.mp4`;
      contentType = 'audio/mp4';
    } else {
      const format = quality ? 
        format => format.qualityLabel === quality && format.hasVideo && format.hasAudio :
        format => format.hasVideo && format.hasAudio;
      
      stream = ytdl(url, {
        filter: format,
        quality: quality ? quality : 'highest'
      });
      filename = `${title}_${quality || 'best'}.mp4`;
      contentType = 'video/mp4';
    }

    // Set headers for file download
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', contentType);

    // Handle stream errors
    stream.on('error', (error) => {
      console.error('Stream error:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Download failed' });
      }
    });

    // Pipe the stream to response
    stream.pipe(res);

  } catch (error) {
    next(error);
  }
});

// Utility functions
function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

function formatViews(views) {
  if (views >= 1000000) {
    return `${(views / 1000000).toFixed(1)}M views`;
  }
  if (views >= 1000) {
    return `${(views / 1000).toFixed(1)}K views`;
  }
  return `${views} views`;
}

module.exports = router;