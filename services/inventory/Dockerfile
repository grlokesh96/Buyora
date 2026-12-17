# syntax=docker/dockerfile:1.7
FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine3.22 AS build
WORKDIR /src
COPY services/inventory/inventory.csproj ./inventory.csproj
RUN --mount=type=cache,target=/root/.nuget/packages dotnet restore ./inventory.csproj
COPY services/inventory/Program.cs ./Program.cs
RUN --mount=type=cache,target=/root/.nuget/packages \
    dotnet publish ./inventory.csproj --configuration Release --no-restore --output /out /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine3.22 AS runtime
WORKDIR /app
COPY --from=build --chown=1654:1654 /out/ ./
COPY --chmod=0555 docker/entrypoint.sh /usr/local/bin/container-entrypoint
ENV ASPNETCORE_HTTP_PORTS=5000 \
    DOTNET_EnableDiagnostics=0 \
    DB_PASSWORD_FILE=/run/secrets/db_password
USER 1654:1654
EXPOSE 5000
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
CMD ["dotnet", "inventory.dll"]
