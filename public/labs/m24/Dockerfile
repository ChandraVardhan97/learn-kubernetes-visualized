# Start with a small box that already has a web server.
FROM busybox:1.37.0
WORKDIR /www
# Put your page into the box.
# --chmod lets the web server read it, whatever the rights on your computer are.
COPY --chmod=644 menu.html index.html
# Run as a normal user, not as root.
USER 1000
CMD ["httpd", "-f", "-p", "8080", "-h", "/www"]
