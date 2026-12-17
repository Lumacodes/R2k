FROM node:22-slim AS builder
WORKDIR /app

COPY frontend/package*.json ./frontend/
RUN cd frontend && npm ci
COPY frontend ./frontend
ARG VITE_CARTOBASE_API_KEY
ENV VITE_CARTOBASE_API_KEY=$VITE_CARTOBASE_API_KEY
RUN cd frontend && npm run build

COPY backend/package*.json ./backend/
RUN cd backend && npm install --legacy-peer-deps
COPY backend ./backend
RUN cd backend && npm run build

FROM node:22-slim
WORKDIR /app/backend
ENV NODE_ENV=production
ENV PORT=7860
ENV FRONTEND_DIST_DIR=/app/frontend/dist

COPY --from=builder /app/frontend/dist /app/frontend/dist
COPY --from=builder /app/backend/package*.json ./
COPY --from=builder /app/backend/node_modules ./node_modules
COPY --from=builder /app/backend/dist ./dist

EXPOSE 7860
CMD ["node", "--enable-source-maps", "./dist/index.mjs"]
