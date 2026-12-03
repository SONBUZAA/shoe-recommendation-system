package com.liutiudiu.shop.service;

import com.liutiudiu.shop.web.ApiException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Pattern;

/** Gửi Gmail. Chưa cấu hình SMTP thì lưu thư thành file HTML trong mail-previews/ để xem thử. */
@Service
public class MailService {
    private static final Logger log = LoggerFactory.getLogger(MailService.class);
    // Tên miền dành riêng để thử, không bao giờ nhận được thư
    private static final Pattern RESERVED = Pattern.compile("\\.(test|local|example|invalid|localhost)$", Pattern.CASE_INSENSITIVE);

    private final ObjectProvider<JavaMailSender> sender;
    private final String user;
    private final String from;
    private final String host;

    public MailService(ObjectProvider<JavaMailSender> sender,
                       @Value("${spring.mail.username:}") String user,
                       @Value("${spring.mail.host:}") String host,
                       @Value("${app.mail-from:}") String from) {
        this.sender = sender;
        this.user = user;
        this.host = host;
        this.from = from == null || from.isBlank() ? "LIU TIU DIU <" + user + ">" : from;
    }

    public boolean enabled() {
        return !host.isBlank() && !user.isBlank() && sender.getIfAvailable() != null;
    }

    /** Gửi thư; lỗi gửi được ném ra dạng ApiException để người gọi quyết định bỏ qua hay báo khách */
    public void send(String to, String subject, String text, String html) {
        String domain = to.contains("@") ? to.substring(to.indexOf('@') + 1) : "";
        if (RESERVED.matcher(domain).find()) {
            log.info("[email] bỏ qua địa chỉ thử {}: {}", to, subject);
            return;
        }
        try {
            JavaMailSender mailSender = sender.getObject();
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(text, html);
            mailSender.send(message);
        } catch (Exception e) {
            log.error("Gửi email thất bại: {}", e.getMessage());
            throw new ApiException("Không gửi được email, vui lòng thử lại sau");
        }
    }

    /** Lưu bản xem thử khi chưa có SMTP, trả về đường dẫn file */
    public Path preview(String name, String html) {
        try {
            Path dir = Path.of("mail-previews");
            Files.createDirectories(dir);
            Path file = dir.resolve(name + ".html");
            Files.writeString(file, html);
            return file.toAbsolutePath();
        } catch (Exception e) {
            log.warn("Không lưu được bản xem thử: {}", e.getMessage());
            return null;
        }
    }
}
