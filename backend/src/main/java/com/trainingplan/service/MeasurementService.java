package com.trainingplan.service;

import com.trainingplan.domain.BodyMeasurement;
import com.trainingplan.dto.MeasurementDtos.*;
import com.trainingplan.repo.MeasurementRepository;
import com.trainingplan.repo.UserRepository;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class MeasurementService {
    private final MeasurementRepository repo;
    private final UserRepository users;

    @Transactional(readOnly = true)
    public List<MeasurementDto> list(Long userId) {
        return repo.findByUserIdOrderByMeasuredOnDesc(userId).stream().map(MeasurementService::toDto).toList();
    }

    public MeasurementDto create(Long userId, MeasurementRequest req) {
        BodyMeasurement m = new BodyMeasurement();
        m.setUser(users.getReferenceById(userId));
        apply(m, req);
        return toDto(repo.save(m));
    }

    public MeasurementDto update(Long userId, Long id, MeasurementRequest req) {
        BodyMeasurement m = owned(userId, id);
        apply(m, req);
        return toDto(m);
    }

    public void delete(Long userId, Long id) {
        repo.delete(owned(userId, id));
    }

    private BodyMeasurement owned(Long userId, Long id) {
        BodyMeasurement m = repo.findById(id).orElseThrow(() -> ApiException.notFound("Measurement"));
        if (!m.getUser().getId().equals(userId)) throw ApiException.notFound("Measurement");
        return m;
    }

    private void apply(BodyMeasurement m, MeasurementRequest r) {
        m.setMeasuredOn(r.measuredOn());
        m.setWeightKg(r.weightKg());
        m.setBodyFatPercent(r.bodyFatPercent());
        m.setChestCm(r.chestCm());
        m.setWaistCm(r.waistCm());
        m.setHipsCm(r.hipsCm());
        m.setBicepsCm(r.bicepsCm());
        m.setThighCm(r.thighCm());
    }

    static MeasurementDto toDto(BodyMeasurement m) {
        return new MeasurementDto(m.getId(), m.getMeasuredOn(), m.getWeightKg(), m.getBodyFatPercent(), m.getChestCm(),
                m.getWaistCm(), m.getHipsCm(), m.getBicepsCm(), m.getThighCm());
    }
}
