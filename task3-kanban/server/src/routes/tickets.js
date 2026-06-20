const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticketController');
const commentsRouter = require('./comments');

router.use('/:id/comments', commentsRouter);

router.get('/', ticketController.list);
router.post('/', ticketController.create);
router.get('/:id', ticketController.getById);
router.patch('/:id', ticketController.update);
router.delete('/:id', ticketController.remove);

module.exports = router;
