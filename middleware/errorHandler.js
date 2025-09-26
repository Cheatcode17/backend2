const errorHandler = (error, req, res, next) => {
  console.error('Error:', error);

  // YouTube-dl errors
  if (error.message.includes('Video unavailable')) {
    return res.status(404).json({ error: 'Video not available or private' });
  }

  if (error.message.includes('Sign in to confirm your age')) {
    return res.status(403).json({ error: 'Age-restricted content not supported' });
  }

  // Generic server error
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
};

module.exports = errorHandler;