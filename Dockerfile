# Image `web`: nginx + ban build cua frontend. Cau hinh nginx (proxy /api, /ws, /go2rtc)
# KHONG nam o day — may chu mount infra/nginx/nginx.conf cua repo backend.

# Stage build luon chay tren kien truc cua may build ($BUILDPLATFORM): ket qua chi la
# file tinh, nen build da kien truc khong can gia lap.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.29-alpine
COPY --from=build /app/dist /usr/share/nginx/html
