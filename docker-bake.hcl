variable "COMPOSE_PROJECT_NAME" {
  default = "app"
}

variable "TAG" {
  default = "latest"
}

variable "LLM" {
  default = "false"
}

variable "SITE_URL" {
  default = ""
}

group "default" {
  targets = ["backend", "frontend", "neurodvs-mock", "speech"]
}

target "backend" {
  context = "backend"
  args = {
    LLM = LLM
  }
  tags = ["${COMPOSE_PROJECT_NAME}-backend:${TAG}"]
  output = ["type=docker"]
}

target "frontend" {
  context = "frontend"
  args = {
    SITE_URL = SITE_URL
  }
  tags = ["${COMPOSE_PROJECT_NAME}-frontend:${TAG}"]
  output = ["type=docker"]
}

target "speech" {
  context = "speech"
  tags = ["${COMPOSE_PROJECT_NAME}-speech:${TAG}"]
  output = ["type=docker"]
}

target "neurodvs-mock" {
  context = "external/neurodvs-mock"
  dockerfile-inline = <<EOT
FROM python:3.12.15-slim@sha256:a6e34c598f2467ed0e9a8d349809fcd8b5c603269512df273a0bb1784edc11b1
RUN useradd --create-home --uid 1000 app
WORKDIR /srv
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
USER app
ENV PYTHONUNBUFFERED=1
EOT
  tags = ["${COMPOSE_PROJECT_NAME}-neurodvs-mock:${TAG}"]
  output = ["type=docker"]
}
