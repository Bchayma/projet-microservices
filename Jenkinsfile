// Jira : commente le résultat du build sur chaque ticket cité dans les nouveaux commits
// (message de commit du type "FOY-12 : ajout du rate limiter").
// À configurer une fois dans Jenkins (voir microservices/README.md, section Jira) :
//   - variables globales JIRA_SITE (https://xxx.atlassian.net) et JIRA_PROJECT (clé, ex. FOY)
//   - identifiant "jira-credentials" (nom d'utilisateur = e-mail Atlassian, mot de passe = jeton API)
// Sans cette configuration, l'étape est ignorée : elle ne fait jamais échouer le build.
def notifierJira() {
    if (!env.JIRA_SITE || !env.JIRA_PROJECT) {
        echo 'Jira : JIRA_SITE ou JIRA_PROJECT non défini, notification ignorée'
        return
    }
    try {
        withCredentials([usernamePassword(credentialsId: 'jira-credentials', usernameVariable: 'JIRA_USER', passwordVariable: 'JIRA_TOKEN')]) {
            withEnv(["BUILD_RESULT=${currentBuild.currentResult}"]) {
                sh '''
                    # Commits depuis le dernier build réussi (sinon : le dernier commit seul)
                    if [ -n "$GIT_PREVIOUS_SUCCESSFUL_COMMIT" ]; then RANGE="$GIT_PREVIOUS_SUCCESSFUL_COMMIT..HEAD"; else RANGE="-1"; fi
                    KEYS=$(git log --format='%s %b' $RANGE 2>/dev/null | grep -oE "\\b$JIRA_PROJECT-[0-9]+\\b" | sort -u || true)
                    if [ -z "$KEYS" ]; then echo "Jira : aucun ticket $JIRA_PROJECT-xx dans les commits"; exit 0; fi
                    BODY=$(printf '{"body":"Build Jenkins %s #%s : *%s*\\\\nDétails : %s"}' "$JOB_NAME" "$BUILD_NUMBER" "$BUILD_RESULT" "$BUILD_URL")
                    for KEY in $KEYS; do
                        CODE=$(curl -s -o /dev/null -w '%{http_code}' -u "$JIRA_USER:$JIRA_TOKEN" \
                            -H 'Content-Type: application/json' -X POST --data "$BODY" \
                            "$JIRA_SITE/rest/api/2/issue/$KEY/comment")
                        echo "Jira : commentaire sur $KEY -> HTTP $CODE"
                    done
                '''
            }
        }
    } catch (err) {
        echo "Jira : notification impossible (${err})"
    }
}

pipeline {
    agent any

    tools {
        maven 'maven3'
    }

  parameters {
      choice(
          name: 'AWS_ACTION',
          // Branche microservices : 'none' par défaut = CI seule, pas de déploiement automatique
          // (Dockerfile, manifestes K8s et Terraform ciblent encore le monolithe)
          choices: ['none', 'deploy', 'destroy'],
          description: 'deploy = EKS + déploiement, none = CI seule (images non publiées), destroy = supprimer les ressources AWS'
      )
  }
    triggers {
            githubPush()
        }

    environment {
        SPRING_DATASOURCE_URL = 'jdbc:mysql://mysql:3306/tpFoyer17?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
        SPRING_DATASOURCE_USERNAME = 'root'
        SPRING_DATASOURCE_PASSWORD = ''
        AWS_REGION   = 'us-east-1'
        CLUSTER_NAME = 'mykubernetes'
        TF_STATE     = '/var/jenkins_home/tfstate/foyer.tfstate'
        // Serveur SonarQube vu depuis Jenkins (réseau Docker "devops")
        SONAR_HOST_URL = 'http://sonar:9000'
    }

    stages {
        stage('CHECKOUT GIT') {
            steps {
                checkout scm
            }
        }

        // Intégration continue : les 6 modules de microservices/ (pom parent microservices/pom.xml)
        stage('MVN CLEAN') {
            steps {
                dir('microservices') {
                    sh 'mvn -B clean'
                }
            }
        }

        stage('ARTIFACT CONSTRUCTION') {
            steps {
                echo 'ARTIFACT CONSTRUCTION...'
                dir('microservices') {
                    sh 'mvn -B package -DskipTests'
                }
            }
        }

        stage('UNIT TESTS') {
            steps {
                echo 'Launching Unit Tests (+ couverture JaCoCo)...'
                dir('microservices') {
                    sh 'mvn -B test'
                }
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: 'microservices/**/target/surefire-reports/*.xml'
                    archiveArtifacts allowEmptyArchive: true, artifacts: 'microservices/**/target/site/jacoco/**'
                }
            }
        }

        stage('MVN SONARQUBE + QUALITY GATE') {
            steps {
                // Quality Gate en échec => build UNSTABLE (orange) au lieu de FAILURE
                catchError(buildResult: 'UNSTABLE', stageResult: 'UNSTABLE') {
                    withCredentials([string(credentialsId: 'sonar-token', variable: 'SONAR_TOKEN')]) {
                        dir('microservices') {
                            // Version du plugin fixée dans microservices/pom.xml (5.x : télécharge son JRE depuis le serveur)
                            // sonar.qualitygate.wait : le scanner attend le verdict du Quality Gate (pas besoin de webhook)
                            sh '''
                                mvn -B org.sonarsource.scanner.maven:sonar-maven-plugin:sonar \
                                  -Dsonar.host.url=$SONAR_HOST_URL -Dsonar.token=$SONAR_TOKEN \
                                  -Dsonar.qualitygate.wait=true -Dsonar.qualitygate.timeout=300
                            '''
                        }
                    }
                }
            }
        }

        stage('PUBLISH TO NEXUS') {
            steps {
                dir('microservices') {
                    sh 'mvn -B deploy -DskipTests -DaltDeploymentRepository=nexus-snapshots::default::http://nexus:8081/repository/maven-snapshots/'
                }
            }
        }

        stage('BUILDING OUR IMAGE') {
            when { expression { params.AWS_ACTION != 'none' } }
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub', usernameVariable: 'DOCKERHUB_USER', passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    // amd64 : les serveurs AWS (t3.medium) ne sont pas en ARM comme le Mac
                    // Le déploiement cible encore le monolithe : on construit son jar (target/*.jar à la racine)
                    sh '''
                    mvn -B package -DskipTests
                    docker build --platform linux/amd64 -t $DOCKERHUB_USER/gl5-g5-foyer:$BUILD_NUMBER -t $DOCKERHUB_USER/gl5-g5-foyer:latest .
                     # Image frontend Angular
                                    docker build --platform linux/amd64 \
                                      -t "$DOCKERHUB_USER/foyer-front:$BUILD_NUMBER" \
                                      -t "$DOCKERHUB_USER/foyer-front:latest" \
                                      ./frontend
                    '''
                }
            }
        }

        stage('DEPLOY OUR IMAGE') {
            when { expression { params.AWS_ACTION != 'none' } }
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub', usernameVariable: 'DOCKERHUB_USER', passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    sh '''
                        echo "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_USER" --password-stdin
                        docker push $DOCKERHUB_USER/gl5-g5-foyer:$BUILD_NUMBER
                        docker push $DOCKERHUB_USER/gl5-g5-foyer:latest

                         # Publier le frontend
                                        docker push "$DOCKERHUB_USER/foyer-front:$BUILD_NUMBER"
                                        docker push "$DOCKERHUB_USER/foyer-front:latest"
                        docker logout
                    '''
                }
            }
        }

                stage('RUN CONTAINER') {
            when { expression { params.AWS_ACTION != 'none' } }
                    steps {
                        withCredentials([usernamePassword(credentialsId: 'dockerhub', usernameVariable: 'DOCKERHUB_USER', passwordVariable: 'DOCKERHUB_TOKEN')]) {
                            sh '''
                                docker rm -f foyer-app || true
                                docker run -d --name foyer-app --network devops --network-alias foyer-app-service -p 8082:8082 \
                                  -e SPRING_DATASOURCE_URL="$SPRING_DATASOURCE_URL" \
                                  -e SPRING_DATASOURCE_USERNAME=root \
                                  -e SPRING_DATASOURCE_PASSWORD= \
                                  $DOCKERHUB_USER/gl5-g5-foyer:$BUILD_NUMBER

                                docker rm -f foyer-front || true
                                docker run -d --name foyer-front --network devops -p 8090:80 \
                                  $DOCKERHUB_USER/foyer-front:$BUILD_NUMBER

                                sleep 5
                                if [ "$(docker inspect -f '{{.State.Running}}' foyer-front)" != "true" ]; then
                                  docker logs foyer-front
                                  exit 1
                                fi
                            '''
                        }
                    }
                }

        stage('TEST AWS CREDENTIALS') {
            when { expression { params.AWS_ACTION != 'none' } }
            steps {
                withCredentials([file(credentialsId: 'aws-credentials', variable: 'AWS_SHARED_CREDENTIALS_FILE')]) {
                    sh 'aws sts get-caller-identity'
                }
            }
        }

        stage('SETUP TERRAFORM') {
            when { expression { params.AWS_ACTION == 'deploy' } }
            steps {
                withCredentials([file(credentialsId: 'aws-credentials', variable: 'AWS_SHARED_CREDENTIALS_FILE')]) {
                    dir('terraform') {
                        sh 'mkdir -p $(dirname $TF_STATE)'
                        sh 'terraform init -input=false -backend-config=path=$TF_STATE'
                        sh 'terraform validate'
                        sh 'terraform apply -auto-approve -input=false'
                    }
                }
            }
        }

        stage('UPDATE KUBECONFIG') {
            when { expression { params.AWS_ACTION == 'deploy' } }
            steps {
                withCredentials([file(credentialsId: 'aws-credentials', variable: 'AWS_SHARED_CREDENTIALS_FILE')]) {
                    sh 'aws eks update-kubeconfig --name $CLUSTER_NAME --region $AWS_REGION --kubeconfig $WORKSPACE/kubeconfig'
                }
            }
        }

        stage('DEPLOY TO AWS KUBERNETES') {
            when { expression { params.AWS_ACTION == 'deploy' } }
            steps {
                withCredentials([file(credentialsId: 'aws-credentials', variable: 'AWS_SHARED_CREDENTIALS_FILE')]) {
                    sh '''
                         export KUBECONFIG=$WORKSPACE/kubeconfig

                                            kubectl get nodes -o wide

                                            # Appliquer les Deployments et Services
                                            kubectl apply -f deployment.yaml
                                            kubectl apply -f service.yaml

                                            # Utiliser les images produites par ce build
                                            kubectl set image deployment/foyer-app \
                                              foyer-app=betchayma/gl5-g5-foyer:$BUILD_NUMBER

                                            kubectl set image deployment/foyer-front \
                                              foyer-front=betchayma/foyer-front:$BUILD_NUMBER

                                            # Attendre le démarrage des applications
                                            kubectl rollout status deployment/foyer-app --timeout=300s
                                            kubectl rollout status deployment/foyer-front --timeout=300s
                    '''
                }
            }
        }

        stage('TEARDOWN TERRAFORM') {
            when { expression { params.AWS_ACTION == 'destroy' } }
            steps {
                withCredentials([file(credentialsId: 'aws-credentials', variable: 'AWS_SHARED_CREDENTIALS_FILE')]) {
                    dir('terraform') {
                        sh 'terraform init -input=false -backend-config=path=$TF_STATE'
                        sh 'terraform destroy -auto-approve -input=false'
                    }
                }
            }
        }
    }
    post {
            always {
                script { notifierJira() }
            }
            success {
                emailext to: 'bettaherchayma77@gmail.com', subject: "SUCCESS : ${env.JOB_NAME} #${env.BUILD_NUMBER}", body: "Build reussi.\nDetails : ${env.BUILD_URL}"
            }
            failure {
                emailext to: 'bettaherchayma77@gmail.com', subject: "FAILURE : ${env.JOB_NAME} #${env.BUILD_NUMBER}", body: "Build en echec.\nConsole : ${env.BUILD_URL}console", attachLog: true
            }
        }
}