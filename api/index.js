const buildApp = require('../backend/src/app');

let appPromise;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const instance = buildApp();
      await instance.ready();
      return instance;
    })();
  }
  return appPromise;
}

module.exports = async (req, res) => {
  const app = await getApp();
  app.server.emit('request', req, res);
};
