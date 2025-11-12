const express = require('express');
const ctrl = require('./controllers');
const router = express.Router();

router.post('/users', ctrl.createUser);
router.get('/users', ctrl.listUsers);
router.get('/users/:id', ctrl.getUser);
router.put('/users/:id', ctrl.updateUser);
router.delete('/users/:id', ctrl.deleteUser);

module.exports = router;
