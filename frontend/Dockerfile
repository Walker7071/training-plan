# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# zmienne wkompilowywane w aplikację (publiczne – nie umieszczaj tu sekretów)
ARG VITE_SHOW_DEMO_ACCOUNTS=true
ARG VITE_OPERATOR_NAME=
ARG VITE_CONTACT_EMAIL=
ENV VITE_SHOW_DEMO_ACCOUNTS=$VITE_SHOW_DEMO_ACCOUNTS \
    VITE_OPERATOR_NAME=$VITE_OPERATOR_NAME \
    VITE_CONTACT_EMAIL=$VITE_CONTACT_EMAIL
RUN npm run build

# ---- serve ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
