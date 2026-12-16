package com.trainingplan;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class TrainingPlanApplication {
    public static void main(String[] args) {
        SpringApplication.run(TrainingPlanApplication.class, args);
    }
}
