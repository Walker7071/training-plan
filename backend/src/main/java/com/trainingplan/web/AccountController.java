package com.trainingplan.web;

import com.trainingplan.dto.AccountDtos.*;
import com.trainingplan.security.AuthUser;
import com.trainingplan.service.AccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** User privacy and preferences: data export, account deletion, access log, UI language. */
@RestController
@RequestMapping("/api/account")
@RequiredArgsConstructor
public class AccountController {
    private final AccountService account;

    @GetMapping("/export")
    public ResponseEntity<Map<String, Object>> export(@AuthenticationPrincipal AuthUser me) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("training-plan-my-data.json").build().toString())
                .contentType(MediaType.APPLICATION_JSON)
                .body(account.exportData(me));
    }

    /** Stores the UI language, which is also used for e-mails and push messages sent to this user. */
    @PutMapping("/locale")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setLocale(@Valid @RequestBody LocaleRequest req, @AuthenticationPrincipal AuthUser me) {
        account.setLocale(me, req.locale());
    }

    @PostMapping("/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@Valid @RequestBody DeleteAccountRequest req, @AuthenticationPrincipal AuthUser me) {
        account.deleteAccount(me, req.password());
    }

    @GetMapping("/access-log")
    public Page<AccessLogDto> accessLog(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size,
                                        @AuthenticationPrincipal AuthUser me) {
        return account.accessLog(me, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
    }
}
