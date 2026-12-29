/** What each exam asks for, and where the course teaches it. Topics and weights come from the CNCF curriculum. */
export type Topic = { text: string; lessons: readonly string[]; /** What the exam wants and no lesson explains yet. */ missing?: string };
export type Domain = { name: string; weight: number; topics: readonly Topic[] };
export type Exam = { id: string; name: string; full: string; format: string; advice: string; source: string; domains: readonly Domain[] };

const t = (text: string, lessons: string, missing?: string): Topic => ({ text, lessons: lessons ? lessons.split(' ') : [], missing });
const pdf = (name: string) => `https://github.com/cncf/curriculum/blob/master/${name}_Curriculum.pdf`;

export const examsChecked = '30 December 2026';

export const exams: readonly Exam[] = [
  {
    id: 'kcna', name: 'KCNA', full: 'Kubernetes and Cloud Native Associate', source: pdf('KCNA'),
    format: 'Multiple-choice questions, online, with somebody watching over the camera.',
    advice: 'Start with this one if Kubernetes is new to you. It asks if you understand the ideas, and you do not have to type commands.',
    domains: [
      { name: 'Kubernetes Fundamentals', weight: 44, topics: [
        t('Core concepts', 'm23-l01 m02-l01 m02-l02 m03-l01 m04-l01 m05-l01'),
        t('Administration', 'm03-l02 m03-l03 m11-l01 m18-l02'),
        t('Scheduling', 'm02-l01 m07-l01 m07-l02'),
        t('Containerization', 'm23-l01 m01-l01 m01-l02'),
      ] },
      { name: 'Container Orchestration', weight: 28, topics: [
        t('Networking', 'm01-l03 m06-l01 m06-l02 m08-l01 m08-l03'),
        t('Security', 'm11-l01 m11-l02 m11-l03 m08-l02'),
        t('Troubleshooting', 'm06-l03 m12-l01 m12-l02'),
        t('Storage', 'm09-l01 m09-l02'),
      ] },
      { name: 'Cloud Native Application Delivery', weight: 16, topics: [
        t('Application delivery', 'm05-l02 m13-l01 m13-l03 m19-l01'),
        t('Debugging', 'm06-l03 m12-l01'),
      ] },
      { name: 'Cloud Native Architecture', weight: 12, topics: [
        t('Observability', 'm12-l03'),
        t('Cloud native ecosystem and principles', 'm19-l03', 'The CNCF, its projects, and the ideas they share.'),
        t('Cloud native community and collaboration', '', 'How the community works, and the roles people have in it.'),
      ] },
    ],
  },
  {
    id: 'ckad', name: 'CKAD', full: 'Certified Kubernetes Application Developer', source: pdf('CKAD'),
    format: 'Two hours of practical tasks in a terminal. You pass with 66% or more.',
    advice: 'For people who build apps and run them on a cluster that somebody else looks after. You may open the Kubernetes documentation during the exam.',
    domains: [
      { name: 'Application Design and Build', weight: 20, topics: [
        t('Define, build and modify container images', 'm01-l02 m22-l03', 'Writing a Dockerfile step by step.'),
        t('Choose the right workload (Deployment, DaemonSet, CronJob and others)', 'm05-l01 m10-l01 m10-l02'),
        t('Multi-container Pods (sidecar, init and others)', 'm04-l02'),
        t('Persistent and ephemeral volumes', 'm04-l03 m09-l01 m09-l02'),
      ] },
      { name: 'Application Deployment', weight: 20, topics: [
        t('Blue/green and canary releases', 'm13-l03', 'Both kinds of release with plain Deployments and Services.'),
        t('Deployments and rolling updates', 'm05-l01 m05-l02'),
        t('Install packages with Helm', 'm13-l01'),
        t('Kustomize', 'm13-l01'),
      ] },
      { name: 'Application Observability and Maintenance', weight: 15, topics: [
        t('API deprecations', 'm14-l03'),
        t('Probes and health checks', 'm05-l03'),
        t('Monitor apps with command line tools', 'm03-l03 m12-l03'),
        t('Container logs', 'm03-l03 m12-l01'),
        t('Debugging', 'm06-l03 m12-l01 m12-l02'),
      ] },
      { name: 'Application Environment, Configuration and Security', weight: 25, topics: [
        t('Resources that extend Kubernetes (CRDs, operators)', 'm16-l01 m16-l02'),
        t('Authentication, authorization and admission control', 'm11-l01 m14-l01'),
        t('Requests, limits and quotas', 'm07-l01 m07-l03'),
        t('ConfigMaps', 'm04-l03'),
        t('Create and use Secrets', 'm04-l03 m11-l03'),
        t('ServiceAccounts', 'm11-l01'),
        t('SecurityContexts and capabilities', 'm11-l02'),
      ] },
      { name: 'Services and Networking', weight: 20, topics: [
        t('NetworkPolicies', 'm08-l02'),
        t('Reach apps through Services, and repair them', 'm06-l01 m06-l02 m06-l03'),
        t('Ingress rules', 'm08-l03'),
      ] },
    ],
  },
  {
    id: 'cka', name: 'CKA', full: 'Certified Kubernetes Administrator', source: pdf('CKA'),
    format: 'Two hours of practical tasks in a terminal. You pass with 66% or more.',
    advice: 'For people who look after the cluster itself. You may open the Kubernetes documentation during the exam. Almost a third of the points are for finding and fixing problems, so do the labs and the debugger as well.',
    domains: [
      { name: 'Storage', weight: 10, topics: [
        t('StorageClasses and dynamic provisioning', 'm09-l02'),
        t('Volume types, access modes and reclaim policies', 'm09-l01 m09-l02', 'Rescuing a volume that is in the state Released.'),
        t('PersistentVolumes and claims', 'm09-l01', 'Creating a PersistentVolume by hand.'),
      ] },
      { name: 'Troubleshooting', weight: 30, topics: [
        t('Clusters and nodes', 'm22-l01 m12-l01'),
        t('Cluster components', 'm22-l01 m18-l01', 'Repairing a control plane that does not start.'),
        t('Resource usage of clusters and apps', 'm12-l03 m17-l01'),
        t('Container output', 'm03-l03 m12-l01'),
        t('Services and networking', 'm06-l03 m12-l02'),
      ] },
      { name: 'Workloads and Scheduling', weight: 15, topics: [
        t('Deployments, rolling updates and rollbacks', 'm05-l01 m05-l02'),
        t('ConfigMaps and Secrets', 'm04-l03'),
        t('Autoscaling', 'm13-l02 m17-l02'),
        t('Self-healing apps', 'm02-l02 m05-l01 m05-l03'),
        t('Admission and scheduling (limits, node affinity and more)', 'm07-l01 m07-l02 m07-l03', 'Priority classes, static Pods and placing a Pod by hand.'),
      ] },
      { name: 'Cluster Architecture, Installation and Configuration', weight: 25, topics: [
        t('Role-based access control (RBAC)', 'm11-l01'),
        t('Prepare machines for a cluster', '', 'Getting Linux machines ready for Kubernetes.'),
        t('Create and manage clusters with kubeadm', 'm18-l02 m22-l01', 'Building a cluster from nothing.'),
        t('The life of a cluster', 'm18-l02 m18-l03'),
        t('A highly available control plane', 'm18-l01', 'Setting one up yourself.'),
        t('Install components with Helm and Kustomize', 'm13-l01'),
        t('Extension interfaces (CNI, CSI, CRI)', 'm08-l01 m09-l02 m02-l03'),
        t('CRDs and operators', 'm16-l01 m16-l02'),
      ] },
      { name: 'Servicing and Networking', weight: 20, topics: [
        t('How Pods reach each other', 'm08-l01'),
        t('Network Policies', 'm08-l02'),
        t('Service types and endpoints', 'm06-l01 m06-l02'),
        t('Gateway API', 'm08-l03'),
        t('Ingress', 'm08-l03'),
        t('CoreDNS', 'm06-l02', 'Changing the settings of CoreDNS.'),
      ] },
    ],
  },
  {
    id: 'cks', name: 'CKS', full: 'Certified Kubernetes Security Specialist', source: pdf('CKS'),
    format: 'Two hours of practical tasks in a terminal. You pass with 67% or more.',
    advice: 'You must pass the CKA before you can take this one. It asks you to protect a cluster and to notice when somebody attacks it.',
    domains: [
      { name: 'Cluster Setup', weight: 15, topics: [
        t('Network policies', 'm08-l02'),
        t('Check the cluster against the CIS benchmark', '', 'What the benchmark is and how to use it.'),
        t('Ingress with TLS', 'm08-l03'),
        t('Protect node metadata and endpoints', '', 'Why Pods should not reach the metadata of a cloud machine.'),
        t('Verify program files before you install them', '', 'Comparing checksums of the Kubernetes programs.'),
      ] },
      { name: 'Cluster Hardening', weight: 15, topics: [
        t('Least access with RBAC', 'm11-l01'),
        t('Careful use of ServiceAccounts', 'm11-l01'),
        t('Restrict access to the API', 'm11-l01 m14-l01', 'The security settings of the API server itself.'),
        t('Upgrade to stay safe', 'm18-l02'),
      ] },
      { name: 'System Hardening', weight: 10, topics: [
        t('Keep the host system small', '', 'Removing what a node does not need.'),
        t('Least privilege for identities', 'm11-l01', 'Access rights of cloud accounts.'),
        t('Limit access from outside', 'm08-l02', 'Firewalls and open ports on nodes.'),
        t('AppArmor and seccomp', 'm11-l02', 'Writing and loading your own profiles.'),
      ] },
      { name: 'Minimize Microservice Vulnerabilities', weight: 20, topics: [
        t('Pod Security Standards', 'm11-l02'),
        t('Manage Secrets', 'm04-l03 m11-l03'),
        t('Isolation (tenants, sandboxed containers)', 'm11-l03 m19-l02', 'Running a Pod in a sandbox.'),
        t('Encryption between Pods', 'm19-l03'),
      ] },
      { name: 'Supply Chain Security', weight: 20, topics: [
        t('Small base images', 'm22-l03'),
        t('Know your supply chain (SBOM, CI/CD, registries)', 'm19-l02 m22-l03'),
        t('Allowed registries, signed images', 'm19-l02 m22-l03'),
        t('Check manifests and images for mistakes', 'm22-l03', 'Tools that check YAML files.'),
      ] },
      { name: 'Monitoring, Logging and Runtime Security', weight: 20, topics: [
        t('Detect unusual behaviour', 'm22-l02', 'Watching what programs do inside containers.'),
        t('Detect threats in all layers', 'm22-l02', 'A map of where attacks can happen.'),
        t('Recognize the phases of an attack', '', 'How an attack usually unfolds.'),
        t('Containers that do not change while they run', 'm11-l02'),
        t('Audit logs', 'm22-l02'),
      ] },
    ],
  },
];
