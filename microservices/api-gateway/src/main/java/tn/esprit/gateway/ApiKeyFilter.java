package tn.esprit.gateway;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Protection minimale (TP) : les écritures exigent l'en-tête X-API-KEY.
 * Inactif tant que GATEWAY_API_KEY est vide. En réel : JWT / OAuth2.
 */
@Component
public class ApiKeyFilter implements GlobalFilter {

    @Value("${GATEWAY_API_KEY:}")
    private String apiKey;

    @Override
    public Mono<Void> filter(ServerWebExchange ex, GatewayFilterChain chain) {
        HttpMethod m = ex.getRequest().getMethod();
        boolean lecture = HttpMethod.GET.equals(m) || HttpMethod.OPTIONS.equals(m);
        if (apiKey.isBlank() || lecture || apiKey.equals(ex.getRequest().getHeaders().getFirst("X-API-KEY"))) {
            return chain.filter(ex);
        }
        ex.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
        return ex.getResponse().setComplete();
    }
}
