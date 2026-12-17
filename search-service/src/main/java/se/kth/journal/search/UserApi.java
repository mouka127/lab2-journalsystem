package se.kth.journal.search;

import io.quarkus.oidc.token.propagation.common.AccessToken;
import io.smallrye.mutiny.Uni;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;

import java.util.List;

@Path("api")
@RegisterRestClient(configKey = "userapi")
@AccessToken
public interface UserApi {

    @GET
    @Path("patients/all")
    Uni<List<PatientSummary>> allPatients();

    @GET
    @Path("practitioners/all")
    Uni<List<PractitionerSummary>> allPractitioners();
}

