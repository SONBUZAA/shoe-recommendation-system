package com.liutiudiu.shop.web;

import org.springframework.http.HttpStatus;

/** Lỗi nghiệp vụ trả về dạng { success:false, message } giống bản Node */
public class ApiException extends RuntimeException {
    private final int status;

    public ApiException(int status, String message) {
        super(message);
        this.status = status;
    }

    public ApiException(String message) {
        this(400, message);
    }

    public int status() {
        return status;
    }

    public static ApiException notFound(String message) {
        return new ApiException(HttpStatus.NOT_FOUND.value(), message);
    }
}
