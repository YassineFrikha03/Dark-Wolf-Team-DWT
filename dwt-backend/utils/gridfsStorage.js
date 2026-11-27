const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const BUCKET_NAME = 'highlightVideos';

const getHighlightBucket = () => {
  if (!mongoose.connection?.db) {
    throw new Error('Connexion MongoDB inactive pour GridFS');
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: BUCKET_NAME
  });
};

const resolveMimeType = (fileName = '') => {
  const ext = path.extname(fileName).toLowerCase();
  switch (ext) {
    case '.webm':
      return 'video/webm';
    case '.mkv':
      return 'video/x-matroska';
    case '.mov':
      return 'video/quicktime';
    case '.ogg':
      return 'video/ogg';
    default:
      return 'video/mp4';
  }
};

/**
 * Enregistre un fichier vidéo local dans MongoDB GridFS et retourne son fileId + taille
 */
const saveFileToGridFS = (filePath, filename, metadata = {}) => {
  return new Promise((resolve, reject) => {
    if (!filePath || !fs.existsSync(filePath)) {
      return resolve(null);
    }

    let stats;
    try {
      stats = fs.statSync(filePath);
    } catch (err) {
      return reject(err);
    }

    if (!stats.size) {
      return resolve(null);
    }

    const bucket = getHighlightBucket();
    const mimeType = resolveMimeType(filename || filePath);
    const uploadStream = bucket.openUploadStream(filename || path.basename(filePath), {
      contentType: mimeType,
      metadata: {
        ...metadata,
        mimeType,
        size: stats.size,
        uploadedAt: new Date()
      }
    });

    const readStream = fs.createReadStream(filePath);

    readStream.on('error', (err) => reject(err));
    uploadStream.on('error', (err) => reject(err));
    uploadStream.on('finish', () => {
      resolve({
        fileId: uploadStream.id.toString(),
        mimeType,
        size: stats.size,
        ext: path.extname(filename || filePath) || '.mp4'
      });
    });

    readStream.pipe(uploadStream);
  });
};

/**
 * Supprime un fichier GridFS par ObjectId (silencieux si déjà absent)
 */
const deleteGridFSFile = async (fileId) => {
  if (!fileId) return;
  try {
    const bucket = getHighlightBucket();
    const objectId = new mongoose.Types.ObjectId(String(fileId));
    await bucket.delete(objectId);
  } catch {
    // Ignorer si le fichier GridFS n'existe plus
  }
};

/**
 * Diffuse un fichier vidéo stocké dans MongoDB GridFS avec support des requêtes HTTP Range (206)
 */
const streamGridFSFile = async (req, res, rawFileId) => {
  try {
    const cleanId = String(rawFileId || '').split('.')[0].trim();
    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      return res.status(400).json({ success: false, message: 'Identifiant média invalide' });
    }

    const bucket = getHighlightBucket();
    const objectId = new mongoose.Types.ObjectId(cleanId);
    const files = await bucket.find({ _id: objectId }).toArray();
    if (!files || files.length === 0) {
      return res.status(404).json({ success: false, message: 'Média highlight introuvable en base de données' });
    }

    const fileDoc = files[0];
    const fileSize = fileDoc.length;
    const contentType = fileDoc.contentType || fileDoc.metadata?.mimeType || resolveMimeType(fileDoc.filename);
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? Math.min(parseInt(parts[1], 10), fileSize - 1) : fileSize - 1;

      if (Number.isNaN(start) || start >= fileSize || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
        return res.end();
      }

      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', chunkSize);

      const downloadStream = bucket.openDownloadStream(objectId, { start, end: end + 1 });
      downloadStream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
      });
      return downloadStream.pipe(res);
    }

    res.status(200);
    res.setHeader('Content-Length', fileSize);
    const downloadStream = bucket.openDownloadStream(objectId);
    downloadStream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
    });
    return downloadStream.pipe(res);
  } catch (error) {
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Erreur lors de la lecture du média GridFS' });
    }
    return undefined;
  }
};

module.exports = {
  BUCKET_NAME,
  saveFileToGridFS,
  deleteGridFSFile,
  streamGridFSFile
};
