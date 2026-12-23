FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --include=dev --legacy-peer-deps

COPY . .

# Build the React/Vite production bundle
RUN npm run build

# Ensure runtime data directories exist and are writable by UID 1000 (built-in node user)
RUN mkdir -p /app/.data /app/public/uploads && chown -R 1000:1000 /app

USER 1000

ENV NODE_ENV=production
ENV PORT=7860
ENV NODE_OPTIONS="--max-old-space-size=384"

EXPOSE 7860

CMD ["node", "--max-old-space-size=384", "dist-server/server.mjs"]
