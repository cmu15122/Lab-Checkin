const createError = require('http-errors');
const express = require('express');
const path = require('path');
const hbs = require('express-handlebars');
const cookieParser = require('cookie-parser');
const bodyParser = require('body-parser');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth').OAuth2Strategy;
const session = require('express-session');
const logger = require('morgan');
const sassMiddleware = require('node-sass-middleware');
const mongoose = require('mongoose');

require('dotenv').config();

const config = require('./util/config');
const helpers = require('./util/helpers');
const branding = require('./util/branding');
const User = require('./models/User');
const Student = require('./models/Student');
const indexRouter = require('./routes/index');
const taRouter = require('./routes/ta');
const checkinRouter = require('./routes/checkin');
const adminRouter = require('./routes/admin');
const loginRouter = require('./routes/login');
const qrcodeRouter = require('./routes/qrcode');

const app = express();

// view engine setup
app.engine('hbs', hbs({
  extname: 'hbs',
  defaultLayout: 'main',
  layoutsDir: path.join(__dirname, '/views/layouts/'),
  partialsDir: path.join(__dirname, '/views/partials/'),
  helpers,
}));
app.set('view engine', 'hbs');

// make display name and URL prefix available to every template
// (`clientConfig` is serialized into window.CMULAB for the React pages)
Object.assign(app.locals, {
  term: branding.term,
  termLower: branding.termLower,
  termPlural: branding.termPlural,
  termPluralLower: branding.termPluralLower,
  basePath: branding.basePath,
  clientConfig: { basePath: branding.basePath, term: branding.term },
});

// various plugins
app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(bodyParser());
app.use(sassMiddleware({
  src: path.join(__dirname, 'public/'),
  dest: path.join(__dirname, 'public/'),
  indentedSyntax: true,
  outputStyle: 'compressed',
  sourceMap: true,
}));
app.use(express.static(path.join(__dirname, 'public')));

// configure passport
passport.use(new GoogleStrategy({
  clientID: process.env.CMULAB_GOOGLE_ID,
  clientSecret: process.env.CMULAB_GOOGLE_SECRET,
  callbackURL: `${process.env.CMULAB_LOC}/login/callback`,
  userProfileURL: 'https://www.googleapis.com/oauth2/v3/userinfo',
  authorizationURL: `https://accounts.google.com/o/oauth2/auth?hd=${config.get('emailDomain')}`
}, (token, tokenSecret, profile, done) => {
  // due to the `hd` (hosted domain) at the end of the authorization URL, we know only CMU accounts can be authenticated
  const email = profile.emails[0].value;
  // check if user is authorized in db
  const student_id = email.slice(0, email.lastIndexOf('@'));
  User.findOne({ _id: student_id }, (err, user) => {
    if (!user) {
      Student.findOne({ _id: student_id }, (err, user) => {
        if (!user) {
          return done(`User ${student_id} is not enrolled in ${config.get('course')}`, false);
        } else {
          return done(err, {student: true, _user: user});
        }
      });
    } else {
      return done(err, {student: false, _user: user});
    }
  });
}));
passport.serializeUser((user, cb) => {
  cb(null, user);
});
passport.deserializeUser((obj, cb) => {
  cb(null, obj);
});
app.use(session({ secret: process.env.SESSION_SECRET }));
app.use(passport.initialize());
app.use(passport.session());

// connect to db
mongoose.connect(process.env.CMULAB_DATABASE);

app.use('/', indexRouter);
app.use('/ta', taRouter);
app.use('/checkin', checkinRouter);
app.use('/admin', adminRouter);
app.use('/login', loginRouter);
app.use('/qrcode', qrcodeRouter);

/* POST go to checkin */
app.post('/go', (req, res) => {
  let { student_id } = req.body;
  // if student_id is not provided, go to home page
  if (!student_id) return res.redirect(branding.url('/'));
  student_id = student_id.trim();
  // convert student_id to lowercase if necessary
  if (config.get('lowercaseStudents')) student_id = student_id.toLowerCase();
  // go to checkin page for student
  res.redirect(branding.url(`/checkin/${student_id}`));
});

// catch 404 and forward to error handler
app.use((req, res, next) => {
  next(createError(404));
});

// error handler
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  res.status(err.status || 500);
  res.render('error', {
    course: config.get('course'),
    loc: process.env.CMULAB_LOC,
    err,
  });
});

module.exports = app;
