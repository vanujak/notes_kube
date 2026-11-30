# Stage 1: Build the Vue 3 app
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve static assets and reverse-proxy /api/ to the backend service
FROM nginx:1.27-alpine

# Override BACKEND_URL in your Kubernetes Deployment env (no trailing slash)
ENV BACKEND_URL=http://backend:3000
ENV NGINX_ENVSUBST_FILTER=^BACKEND_URL$

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
