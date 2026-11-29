import {mediaDevProxy} from './scripts/media-dev-proxy.mjs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
let publicContactEmail='';

// https://vite.dev/config/
export default defineConfig({
  build: {
    rollupOptions: {
      input: ['index.html','live-portrait.html','google-signin.html'],
    },
  },
  server: {
    allowedHosts: true,
    host: '0.0.0.0',
    port: 5176,
    strictPort: true,
    proxy: {
      '/khalil-media': mediaDevProxy(),
      // Use the updated live and archive routes in the local preview.
      '^/api/(?:live-stream(?:/|$)|live-requests(?:/|$)|live-sessions(?:/|$)|admin/dj-service-builder(?:/|$)|admin/sessions(?:\\?|$)|archive/upload-(?:audio|cover)(?:\\?|$)|admin/live-recordings/[^/]+/metadata(?:\\?|$))': {
        target: process.env.VITE_LIVE_PROXY_TARGET || 'http://127.0.0.1:4310',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            if (request.headers.origin === `http://${request.headers.host}` || request.headers.origin === `https://${request.headers.host}`) proxyRequest.removeHeader('origin');
          });
        },
      },
      '^/api/admin/storage/[^/]+$': {target:process.env.VITE_BOOKING_ROOM_PROXY_TARGET || 'http://127.0.0.1:4310',changeOrigin:true},
      '/api/auth/profile': {
        target: process.env.VITE_BOOKING_ROOM_PROXY_TARGET || 'http://127.0.0.1:4310',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            if (request.headers.origin === `http://${request.headers.host}` || request.headers.origin === `https://${request.headers.host}`) proxyRequest.removeHeader('origin');
          });
        },
      },
      '/api/service-requests/mine': {
        target: process.env.VITE_BOOKING_ROOM_PROXY_TARGET || 'http://127.0.0.1:4310',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            if (request.headers.origin === `http://${request.headers.host}` || request.headers.origin === `https://${request.headers.host}`) proxyRequest.removeHeader('origin');
          });
        },
      },
      '/api/admin/pricing': {
        target: process.env.VITE_PRICING_PROXY_TARGET || 'http://127.0.0.1:4310',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            if (request.headers.origin === `http://${request.headers.host}` || request.headers.origin === `https://${request.headers.host}`) proxyRequest.removeHeader('origin');
          });
        },
      },
      '^/api/service-requests/[^/]+/(?:admin-order-edit|order-edit|undo-modification|client-delete)(?:\\?|$)': {
        target: process.env.VITE_BOOKING_ROOM_PROXY_TARGET || 'http://127.0.0.1:4310',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            if (request.headers.origin === `http://${request.headers.host}` || request.headers.origin === `https://${request.headers.host}`) proxyRequest.removeHeader('origin');
          });
        },
      },
      // Booking calls use the locally developed room routes while the remaining APIs use their configured host.
      '^/api/bookings/[^/]+/room(?:/|\\?|$)': {
        target: process.env.VITE_BOOKING_ROOM_PROXY_TARGET || 'http://127.0.0.1:4310',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            if (request.headers.origin === `http://${request.headers.host}` || request.headers.origin === `https://${request.headers.host}`) proxyRequest.removeHeader('origin');
          });
        },
      },
      // The mailbox always sends from OVH's fixed IP, even when other APIs run locally.
      // Keep inbox, send and send-status on the same authenticated mailbox service.
      '/api/admin/mail': {
        target: process.env.VITE_MAIL_PROXY_TARGET || 'https://api.djkhalilnahhat.ca',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            const origin = request.headers.origin;
            if (origin === `http://${request.headers.host}` || origin === `https://${request.headers.host}`) proxyRequest.removeHeader('origin');
          });
        },
      },
      '/api/ai-booking': {
        ws: true,
        target: process.env.VITE_AI_BOOKING_PROXY_TARGET || process.env.VITE_BACKEND_PROXY_TARGET || 'https://api.djkhalilnahhat.ca',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            if (request.headers.origin === `http://${request.headers.host}` || request.headers.origin === `https://${request.headers.host}`) proxyRequest.removeHeader('origin');
          });
        },
      },
      '/api/player/stems': {
        target: process.env.VITE_STEM_PROXY_TARGET || process.env.VITE_BACKEND_PROXY_TARGET || 'https://api.djkhalilnahhat.ca',
        changeOrigin: true,
      },
      '/api': {
        ws: true,
        target: process.env.VITE_BACKEND_PROXY_TARGET || 'https://api.djkhalilnahhat.ca',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            // /api is same-origin for the browser; this hop is server-to-server.
            // Preserve cross-origin headers so unrelated websites stay rejected.
            const origin = request.headers.origin;
            if (origin === `http://${request.headers.host}` || origin === `https://${request.headers.host}`) {
              proxyRequest.removeHeader('origin');
            }
          });
        },
      },
    },
  },
  preview: { host: '0.0.0.0' },
  // Prepare background dependencies at startup so opening an encoder or model does not trigger a mid-session reload.
  optimizeDeps: { include: ['@mediapipe/tasks-vision', 'onnxruntime-web', '@breezystack/lamejs'] },
  plugins: [react(), {
    name:'business-contact-metadata',
    configResolved(config){publicContactEmail=config.env.VITE_PUBLIC_CONTACT_EMAIL?.trim()||'';},
    transformIndexHtml(html){return publicContactEmail?html.replace('"email": "bookings@djkhalilnahhat.ca"',`"email": ${JSON.stringify(publicContactEmail)}`):html;},
  }],
});
