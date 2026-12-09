package tn.esprit.chambre;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients
public class ChambreServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(ChambreServiceApplication.class, args);
    }
}
