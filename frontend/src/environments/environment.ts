const esLocal = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname ?? 'localhost');

export const environment = {
  production: !esLocal,
  // En local usa el Flask de :5000; publicado usa la API en Render.
  apiUrl: esLocal ? 'http://localhost:5000/api' : 'https://juego-magia-api.onrender.com/api',
};
