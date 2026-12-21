FROM node:22-alpine

WORKDIR /app

# Create a non-root user compatible with Hugging Face Spaces (UID 1000)
RUN addgroup -g 1000 -S appgroup && adduser -u 1000 -S appuser -G appgroup || true

COPY package*.json ./
RUN npm ci --include=dev

COPY . .

# Build the React/Vite production bundle
RUN npm run build

# Ensure runtime data directories exist and are writable by UID 1000
RUN mkdir -p /app/.data /app/public/uploads && chown -R 1000:1000 /app

USER 1000

ENV NODE_ENV=production
ENV PORT=7860
ENV NODE_OPTIONS="--max-old-space-size=1024"

EXPOSE 7860

CMD ["sh", "-c", "./node_modules/.bin/tsx server.ts"]
