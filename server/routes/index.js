const express = require('express');
const { url } = require('./../util/branding');

const router = express.Router();

/* GET home page */
router.get('/', (req, res) => {
  res.redirect(url('/login'));
});

module.exports = router;
