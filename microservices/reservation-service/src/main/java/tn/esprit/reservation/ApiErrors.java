package tn.esprit.reservation;

import io.github.resilience4j.ratelimiter.RequestNotPermitted;
import org.axonframework.commandhandling.CommandExecutionException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiErrors {

    @ExceptionHandler(RequestNotPermitted.class)
    @ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
    public String tropDeRequetes() {
        return "Limite de 5 requetes par seconde atteinte";
    }

    @ExceptionHandler(CommandExecutionException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public String regleMetier(CommandExecutionException e) {
        return e.getMessage();
    }
}
