package utez.edu.mx.back.file.service;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.file.controller.dto.FileUploadResponse;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;
import java.util.regex.Pattern;

@Slf4j
@Service
public class FileStorageService {

    public static final String PUBLIC_PATH = "/api/public/files/";
    private static final long MAX_SIZE_BYTES = 5L * 1024 * 1024;
    private static final int HEADER_SIZE = 12;
    private static final Pattern FILENAME_PATTERN =
            Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)$");

    @Value("${app.upload.dir}")
    private String uploadDir;

    private Path root;

    @PostConstruct
    void init() {
        root = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException ex) {
            throw new UncheckedIOException("Could not create upload directory " + root, ex);
        }
        log.info("Uploads directory: {}", root);
    }

    public FileUploadResponse store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Debes adjuntar una imagen");
        }
        if (file.getSize() > MAX_SIZE_BYTES) {
            throw new BadRequestException("La imagen excede el tamaño máximo permitido de 5 MB");
        }
        ImageType type = ImageType.detect(readHeader(file))
                .orElseThrow(() -> new BadRequestException("Solo se permiten imágenes JPG, PNG o WEBP"));
        String filename = UUID.randomUUID() + "." + type.getExtension();
        Path target = root.resolve(filename);
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, target);
        } catch (IOException ex) {
            throw new UncheckedIOException("Could not store file " + filename, ex);
        }
        return new FileUploadResponse(PUBLIC_PATH + filename, filename);
    }

    public StoredFile load(String filename) {
        if (filename == null || !FILENAME_PATTERN.matcher(filename).matches()) {
            throw new BadRequestException("El nombre del archivo no es válido");
        }
        Path path = root.resolve(filename).normalize();
        if (!path.startsWith(root) || !Files.isRegularFile(path)) {
            throw new ResourceNotFoundException("No se encontró el archivo solicitado");
        }
        String extension = filename.substring(filename.lastIndexOf('.') + 1);
        ImageType type = ImageType.fromExtension(extension)
                .orElseThrow(() -> new BadRequestException("El nombre del archivo no es válido"));
        return new StoredFile(new FileSystemResource(path), type.getMediaType());
    }

    private byte[] readHeader(MultipartFile file) {
        try (InputStream in = file.getInputStream()) {
            return in.readNBytes(HEADER_SIZE);
        } catch (IOException ex) {
            throw new UncheckedIOException("Could not read uploaded file", ex);
        }
    }
}
