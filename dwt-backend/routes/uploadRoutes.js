const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const upload = require('../middlewares/upload');

// @desc    Téléverser un fichier média (vidéo MP4, affiche, photo produit, bannière, avatar)
// @route   POST /api/upload
// @access  Public / Admin
router.post('/', (req, res) => {
  upload.any()(req, res, (err) => {
    if (err) {
      console.error('Erreur Multer upload :', err.message);
      return res.status(400).json({
        success: false,
        message: err.message || 'Erreur lors du téléversement du fichier'
      });
    }

    const file = req.file || (req.files && req.files[0]);

    if (!file) {
      return res.status(400).json({
        success: false,
        message: 'Aucun fichier n\'a été fourni pour le téléversement'
      });
    }

    // URL d'accès relative et absolue
    const filePath = `/uploads/${file.filename}`;
    const fullUrl = `${req.protocol}://${req.get('host')}${filePath}`;

    // Copie de sécurité vers public/uploads uniquement pour les médias légers non vidéo (vite proxy sert déjà /uploads)
    try {
      const skipPublicVideoCopy = (file.mimetype && file.mimetype.startsWith('video/'))
        || /\.(mp4|webm|mov|mkv|avi|ogg|m4v)$/i.test(file.filename)
        || (file.size || 0) >= 10 * 1024 * 1024;
      const frontendPublicUploads = path.join(__dirname, '../../dwt-frontend/public/uploads');
      if (!skipPublicVideoCopy && fs.existsSync(frontendPublicUploads)) {
        fs.copyFileSync(file.path, path.join(frontendPublicUploads, file.filename));
      }
      if (/\.(glb|gltf|bin)$/i.test(file.filename)) {
        const frontendPublicModels = path.join(__dirname, '../../dwt-frontend/public/models');
        if (fs.existsSync(frontendPublicModels)) {
          fs.copyFileSync(file.path, path.join(frontendPublicModels, file.filename));
        }
      }
    } catch (copyErr) {
      // Ignorer si dossier inaccessible
    }

    const isVideo = file.mimetype.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi|ogg|m4v)$/i.test(file.filename);
    const isAudio = file.mimetype.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|opus|flac)$/i.test(file.filename);
    const isModel = /\.(glb|gltf)$/i.test(file.filename);

    res.status(200).json({
      success: true,
      message: isAudio
        ? 'Message vocal / fichier audio téléversé avec succès.'
        : isVideo
        ? 'Vidéo téléversée avec succès.'
        : isModel
        ? 'Modèle 3D GLB téléversé avec succès.'
        : 'Image téléversée avec succès.',
      fileUrl: filePath,
      filePath: filePath,
      modelUrl: isModel ? `/models/${file.filename}` : null,
      url: fullUrl,
      isVideo,
      isAudio,
      isModel,
      file: {
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        path: filePath,
        url: fullUrl,
        isVideo,
        isAudio,
        isModel
      }
    });
  });
});

module.exports = router;
