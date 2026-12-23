FROM node:20 AS build

# 设置工作目录
WORKDIR /app

COPY . .
RUN npm config set registry  https://registry.npmmirror.com  
RUN npm install
RUN npm run build
# 源码目录的权限可能只允许所有者读取，nginx 会因此读不到词库
RUN chmod -R a+rX build

# 将构建好的 React 应用复制到 Nginx 容器的默认站点目录
FROM nginx:alpine
COPY ./public/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /app
