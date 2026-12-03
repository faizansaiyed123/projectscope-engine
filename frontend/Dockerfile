FROM node:22-alpine AS build

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .

ARG VITE_API_BASE_URL=http://localhost:8000
ARG VITE_COMPANY_CONFIG_ID=cynbit
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_COMPANY_CONFIG_ID=${VITE_COMPANY_CONFIG_ID}

RUN npm run build

FROM nginx:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
