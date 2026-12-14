const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { corsOptions } = require('./config/cors');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const { requestLogger } = require('./middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const v1Routes = require('./routes');

const app = express();

// Trust first reverse proxy (Render / Vercel / Cloud Load Balancers) for accurate rate limiting
app.set('trust proxy', 1);

app.use(helmet());
app.use(compression());
app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(requestLogger);

app.use('/api/v1', apiRateLimiter, v1Routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
