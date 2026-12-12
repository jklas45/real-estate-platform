# Accessibility/performance audit runner: Chromium + matching ChromeDriver from
# Alpine's repos (versions always match), Lighthouse CLI and @axe-core/cli.
FROM node:20-alpine
RUN apk add --no-cache chromium chromium-chromedriver bash curl \
 && test -x /usr/bin/chromium-browser -o -x /usr/bin/chromium
ENV CHROME_PATH=/usr/bin/chromium-browser
RUN npm install -g --no-audit --no-fund lighthouse@12 @axe-core/cli@4 \
 && test -x "$(npm prefix -g)/bin/lighthouse" && test -x "$(npm prefix -g)/bin/axe"
WORKDIR /audit
COPY run-audits.sh /usr/local/bin/run-audits
RUN chmod +x /usr/local/bin/run-audits
ENTRYPOINT ["run-audits"]
