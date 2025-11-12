FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --only=production --silent; else npm install --only=production --silent; fi
COPY . .
EXPOSE 4000
CMD ["node", "src/index.js"]
