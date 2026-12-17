package se.kth.journal.search;

import io.quarkus.oidc.token.propagation.common.AccessToken;
import io.smallrye.mutiny.Uni;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;

import java.util.List;

@Path("api")
@RegisterRestClient(configKey = "clinicalapi")
@AccessToken
public interface ClinicalApi {

    @GET
    @Path("conditions/all")
    Uni<List<ClinicalCondition>> allConditions();

    @GET
    @Path("encounters/all")
    Uni<List<ClinicalEncounter>> allEncounters();
}

