# syntax=docker/dockerfile:1
# Image des sauvegardes EM2D (D-027) : les outils PostgreSQL de la même version que la base,
# age pour chiffrer, rclone pour envoyer une copie hors du serveur.
FROM rclone/rclone:1.76 AS rclone

FROM postgres:17-alpine
ARG TARGETARCH
# age : binaire officiel. Les sommes SHA-256 sont vérifiées par Docker au téléchargement :
# un fichier modifié en chemin fait échouer la construction.
ADD --checksum=sha256:63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd \
    https://github.com/FiloSottile/age/releases/download/v1.4.0/age-v1.4.0-linux-amd64.tar.gz /tmp/age-amd64.tgz
ADD --checksum=sha256:2d6f8a8c3eb30f365103993601a71fce71e57eeccf6a4c43c42192f899eab436 \
    https://github.com/FiloSottile/age/releases/download/v1.4.0/age-v1.4.0-linux-arm64.tar.gz /tmp/age-arm64.tgz
RUN tar -xzf /tmp/age-${TARGETARCH}.tgz -C /tmp \
    && mv /tmp/age/age /tmp/age/age-keygen /usr/local/bin/ \
    && rm -rf /tmp/age /tmp/age-*.tgz
COPY --from=rclone /usr/local/bin/rclone /usr/local/bin/rclone

COPY --chmod=755 scripts/ /usr/local/bin/
ENV TZ=UTC
# Le conteneur attend l'heure prévue chaque jour, lance la sauvegarde, et recommence
ENTRYPOINT []
CMD ["planificateur.sh"]
